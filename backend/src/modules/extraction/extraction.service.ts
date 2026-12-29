import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { normalizeVi, type FoodExtractionInput, type ExtractionDraft, type ExtractionJob, type ExtractedCandidate, type FoodExtractionResult } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';
import { findFoodMatches } from '../food-studio/food-matching';
import { ImportsService } from '../imports/imports.service';
import { PlacesService } from '../places/places.service';
import { SubmissionsService } from '../submissions/submissions.service';
import { ChatExtractionProvider, type FoodExtractionProvider } from './extraction.provider';
import type { MenuImage } from './extraction-image';
import { IMAGE_PROMPT_VERSION, PROMPT_VERSION, SCHEMA_VERSION } from './extraction.prompt';
import {
  categoryKey, extractionFingerprint, ExtractionError, isInvalidExtractionOutput, prepareExtraction, suggestDishName, toImportRow,
  validateExtractionOutput, validateHumanEdit, type ValidatedCandidate,
} from './extraction.validation';

const MAX_ATTEMPTS = 2;
const REANALYSIS_SEPARATOR = ':reanalyze:';

export interface IntakeExtraction {
  provider: FoodExtractionProvider & { model: string; providerKey: string };
  promptVersion: string;
  maxConcurrent: number;
  refresh?: string;
}

interface JobRow {
  id: string; source_id: string; requested_by: string; fingerprint: string; provider: string; model: string;
  prompt_version: string; schema_version: string; area_hint: string | null; image_input?: boolean;
  status: ExtractionJob['status']; attempts: number; candidate_count: number;
  error_code: string | null; retryable: boolean; usage: ExtractionJob['usage'];
  created_at: Date; started_at: Date; completed_at: Date | null;
}
interface CandidateRow {
  id: string; position: number; original: ValidatedCandidate; edited: ExtractionDraft | null;
  edited_at: Date | null; submission_id: string | null; intake_decision?: 'rejected' | null;
}

function jobInfo(row: JobRow): ExtractionJob {
  const status = row.status === 'processing' && Date.now() - row.started_at.getTime() > 90000 ? 'failed' : row.status;
  const interrupted = status !== row.status;
  return {
    id: row.id, sourceId: row.source_id, status, model: row.model, ...(row.image_input ? { imageInput:true } : {}), promptVersion: row.prompt_version,
    schemaVersion: row.schema_version, attempts: row.attempts, candidateCount: row.candidate_count,
    errorCode: interrupted ? 'AI_INTERRUPTED' : row.error_code,
    retryable: row.error_code !== 'AI_PROVIDER_QUOTA_ZERO' && (interrupted || row.retryable) && row.attempts < MAX_ATTEMPTS,
    manualRetryable: status === 'failed' && (row.error_code === 'AI_PROVIDER_QUOTA_ZERO' ||
      (isInvalidExtractionOutput(row.error_code) && row.attempts < MAX_ATTEMPTS)),
    canReanalyze: status === 'failed' && !row.image_input && !row.prompt_version.startsWith('intake-') &&
      row.attempts >= MAX_ATTEMPTS && row.error_code !== 'AI_PROVIDER_QUOTA_ZERO' &&
      (interrupted || row.retryable || isInvalidExtractionOutput(row.error_code)),
    createdAt: row.created_at.toISOString(), startedAt: row.started_at.toISOString(),
    completedAt: row.completed_at?.toISOString() ?? null, usage: row.usage,
  };
}

function canRetryJob(row: JobRow, allowManualRetry: boolean) {
  const info = jobInfo(row);
  return info.status === 'failed' &&
    (info.retryable || (allowManualRetry && info.manualRetryable));
}

function canRecoverFromSource(errorCode: string | null) {
  return isInvalidExtractionOutput(errorCode) || errorCode === 'AI_TIMEOUT';
}

@Injectable()
export class FoodExtractionService {
  constructor(
    private readonly db: Db,
    private readonly collector: CollectorService,
    private readonly provider: ChatExtractionProvider,
    private readonly imports: ImportsService,
    private readonly places: PlacesService,
    private readonly submissions: SubmissionsService,
  ) {}

  capabilities() { return this.provider.capabilities(); }

  async history(sourceId: string): Promise<ExtractionJob[]> {
    return this.collector.withAiSource(sourceId, async (_input, client) =>
      (await this.db.query<JobRow>('SELECT * FROM ai_extraction_jobs WHERE source_id=$1 ORDER BY created_at DESC, id DESC LIMIT 20', [sourceId], client)).map(jobInfo));
  }

  async detail(id: string): Promise<FoodExtractionResult> {
    const job = await this.getJob(id);
    if (job.status === 'permission_required') return { ...jobInfo(job), candidates: [] };
    return this.collector.withAiSource(job.source_id, async (input, client) => {
      const current = (await this.db.one<JobRow>('SELECT * FROM ai_extraction_jobs WHERE id=$1', [id], client))!;
      const rows = await this.rows(id, client);
      return { ...jobInfo(current), candidates: await this.analyzeCandidates(rows, input, client) };
    });
  }

  async retry(id: string, user: string, image?: MenuImage, allowManualRetry = false) {
    const job = await this.getJob(id);
    if (![PROMPT_VERSION, IMAGE_PROMPT_VERSION].includes(job.prompt_version) && job.prompt_version.startsWith('intake-')) {
      throw new ConflictException('INTAKE_RETRY_FROM_QUEUE');
    }
    if (!canRetryJob(job, allowManualRetry)) throw new ConflictException('AI_RETRY_UNAVAILABLE');
    if (!!job.image_input !== !!image) throw new BadRequestException('AI_IMAGE_REATTACH_REQUIRED');
    return this.start(job.source_id, user, job.area_hint ?? undefined, job, image, allowManualRetry);
  }

  async reanalyze(id: string, user: string) {
    const job = await this.getJob(id);
    if (!jobInfo(job).canReanalyze) throw new ConflictException('AI_REANALYSIS_UNAVAILABLE');
    return this.start(job.source_id, user, job.area_hint ?? undefined, undefined, undefined, false, undefined, job.id);
  }

  async startImage(sourceId: string, user: string, image: MenuImage, area?: string) {
    return this.start(sourceId, user, area, undefined, image);
  }

  async start(sourceId: string, user: string, area?: string, retry?: JobRow, image?: MenuImage,
    allowManualRetry = false, intake?: IntakeExtraction, reanalyzeFrom?: string,
  ): Promise<FoodExtractionResult> {
    // Check the server-owned permissions before creating a job or calling the provider.
    const provider = intake?.provider ?? this.provider;
    const capabilities = provider.capabilities();
    const claim = await this.collector.withAiSource(sourceId, async (input, client) => {
      if (!capabilities.configured) throw new ServiceUnavailableException('AI_NOT_CONFIGURED');
      if (image && !capabilities.image) throw new ServiceUnavailableException('AI_IMAGE_NOT_AVAILABLE');
      if (image) await this.ensureImageReference(sourceId, client);
      const prepared = prepareExtraction(input, area, capabilities.maxInputChars, image);
      const key = intake ? [provider.providerKey, intake.promptVersion, intake.refresh ?? ''].join('#') : provider.providerKey;
      const inputFingerprint = extractionFingerprint(prepared, key, provider.model);
      const reanalysisPrefix = inputFingerprint + REANALYSIS_SEPARATOR;
      // A failed job owns at most one new analysis per input. Retries keep that analysis's identity.
      const parent = reanalyzeFrom ?? retry?.fingerprint.split(REANALYSIS_SEPARATOR)[1];
      const fingerprint = parent ? reanalysisPrefix + parent : inputFingerprint;
      if (retry && retry.fingerprint !== fingerprint) throw new ConflictException('AI_INPUT_CHANGED');
      const existing = await this.db.one<JobRow>(
        `SELECT * FROM ai_extraction_jobs WHERE source_id=$1 AND status<>'permission_required'
         AND (fingerprint=$2 OR ($4::boolean AND starts_with(fingerprint, $3)))
         ORDER BY created_at DESC, id DESC LIMIT 1`,
        [sourceId, fingerprint, reanalysisPrefix, !intake && !retry && !reanalyzeFrom], client,
      );
      if (retry && (!existing || existing.id !== retry.id || existing.attempts !== retry.attempts ||
          !canRetryJob(existing, allowManualRetry))) {
        throw new ConflictException('AI_RETRY_UNAVAILABLE');
      }
      if (intake && existing && canRetryJob(existing, true) && existing.attempts < MAX_ATTEMPTS) retry = existing;
      if (existing && !retry) {
        const missingResult = existing.status === 'insufficient' ||
          (existing.status === 'failed' && canRecoverFromSource(existing.error_code));
        if (missingResult && prepared.sourceAddressCandidate) {
          const validated = validateExtractionOutput({ candidates: [] }, sourceId, prepared, capabilities.maxCandidates);
          await this.saveValidated(existing, validated, existing.usage, input, client);
        }
        return { job: existing, prepared: null };
      }
      const running = await this.db.one<{ count: number }>(
        "SELECT count(*)::int AS count FROM ai_extraction_jobs WHERE status='processing' AND started_at > now() - interval '90 seconds' AND (prompt_version LIKE 'intake-%')=$1",
        [Boolean(intake)], client,
      );
      if (running && running.count >= (intake?.maxConcurrent ?? this.provider.maxConcurrent)) throw new ConflictException('AI_BUSY');
      const job = retry
        ? await this.db.one<JobRow>(
          "UPDATE ai_extraction_jobs SET status='processing', attempts=attempts+1, started_at=now(), completed_at=NULL, error_code=NULL, retryable=false WHERE id=$1 RETURNING *",
          [retry.id], client,
        )
        : await this.db.one<JobRow>(
          "INSERT INTO ai_extraction_jobs(source_id,requested_by,fingerprint,provider,model,prompt_version,schema_version,area_hint,status,image_input) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'processing',$9) RETURNING *",
          [sourceId, user, fingerprint, capabilities.provider, provider.model, intake?.promptVersion ?? (image ? IMAGE_PROMPT_VERSION : PROMPT_VERSION), SCHEMA_VERSION, area, !!image], client,
        );
      return { job: job!, prepared };
    });

    if (!claim.prepared) return this.detail(claim.job.id);
    const { job, prepared } = claim;
    try {
      // This check uses the latest stored rights after claiming and releases the lock before network I/O.
      if (image) await this.collector.withAiSource(sourceId, async (_input, c) => this.ensureImageReference(sourceId, c));
      else await this.collector.handoff(sourceId);
      let usage: JobRow['usage'] = null;
      let validated: ValidatedCandidate[];
      try {
        const response = await provider.extract(prepared);
        usage = response.usage;
        validated = validateExtractionOutput(response.output, sourceId, prepared, capabilities.maxCandidates);
      } catch (error) {
        if (!(error instanceof ExtractionError) || !canRecoverFromSource(error.code) || !prepared.sourceAddressCandidate) throw error;
        validated = validateExtractionOutput({ candidates: [] }, sourceId, prepared, capabilities.maxCandidates);
      }
      await this.collector.withAiSource(sourceId, async (input, client) => {
        if (image) await this.ensureImageReference(sourceId, client);
        await this.saveValidated(job, validated, usage, input, client);
      });
    } catch (error) {
      const denied = error instanceof ForbiddenException || error instanceof NotFoundException;
      const failure = error instanceof ExtractionError ? error : new ExtractionError(denied ? 'AI_NOT_ALLOWED' : 'AI_PROCESSING_FAILED');
      await this.db.query(
        "UPDATE ai_extraction_jobs SET status=$3, error_code=$4, retryable=$5, completed_at=now() WHERE id=$1 AND attempts=$2 AND status='processing'",
        [job.id, job.attempts, denied ? 'permission_required' : 'failed', failure.code, failure.retryable],
      );
    }
    return this.detail(job.id);
  }

  private async saveValidated(job: JobRow, candidates: ValidatedCandidate[], usage: JobRow['usage'],
    input: FoodExtractionInput, client: PoolClient) {
    const saved = await this.db.one<{ id: string }>(
      'UPDATE ai_extraction_jobs SET status=$3, candidate_count=$4, usage=$5, completed_at=now(), error_code=NULL, retryable=false WHERE id=$1 AND attempts=$2 AND status=$6 RETURNING id',
      [job.id, job.attempts, candidates.length ? 'completed' : 'insufficient', candidates.length, usage, job.status], client,
    );
    if (!saved) return;
    for (const [index, original] of candidates.entries()) {
      await this.db.query('INSERT INTO ai_extraction_candidates(job_id,position,original) VALUES($1,$2,$3)',
        [job.id, index, original], client);
    }
    if (candidates.length && !job.prompt_version.startsWith('intake-')) {
      await this.stageUnsubmitted(job, input, client);
    }
  }

  async stageForReview(jobId: string) {
    const job = await this.getJob(jobId);
    if (job.status !== 'completed') return;
    await this.collector.withAiSource(job.source_id, (input, client) => this.stageUnsubmitted(job, input, client));
  }

  // Include completed candidates created before automatic staging was introduced.
  async reconcileReview() {
    const jobs = await this.db.query<JobRow>(`
      SELECT j.* FROM ai_extraction_jobs j JOIN collector_sources s ON s.id=j.source_id
      WHERE j.status='completed' AND s.document#>>'{rights,storage}'='allowed' AND s.document#>>'{rights,ai}'='allowed'
        AND EXISTS (SELECT 1 FROM ai_extraction_candidates a
          WHERE a.job_id=j.id AND a.submission_id IS NULL AND a.intake_decision IS NULL)
        AND (j.prompt_version NOT LIKE 'intake-%' OR EXISTS (
          SELECT 1 FROM studio_collection_queue q WHERE q.extraction_job_id=j.id AND q.state='completed' AND q.result_code='READY_FOR_REVIEW'
        ))
      ORDER BY j.created_at, j.id`);
    for (const job of jobs) {
      try {
        await this.collector.withAiSource(job.source_id, (input, client) => this.stageUnsubmitted(job, input, client));
      } catch (error) {
        if (!(error instanceof ForbiddenException || error instanceof NotFoundException)) throw error;
      }
    }
  }

  private async stageUnsubmitted(job: JobRow, input: FoodExtractionInput, client: PoolClient) {
    const rows = await this.rows(job.id, client);
    const pending = new Set(rows.filter((row) => !row.submission_id && !row.intake_decision).map((row) => row.id));
    if (!pending.size) return;
    const candidates = await this.analyzeCandidates(rows, input, client);
    await this.stageCandidates(job.id, input, candidates.filter((candidate) => pending.has(candidate.id)),
      job.requested_by, client, job.prompt_version.startsWith('intake-'));
  }

  private async ensureImageReference(sourceId: string, client: PoolClient) {
    if (!await this.db.one("SELECT 1 FROM collector_sources WHERE id=$1 AND document#>>'{rights,reference}'='allowed'", [sourceId], client)) {
      throw new ForbiddenException('AI_IMAGE_PERMISSION_REQUIRED');
    }
  }

  async edit(id: string, actor: string, draftInput: unknown, expectedEditedAt: string | null, intake = false) {
    const { jobId, sourceId } = await this.locate(id);
    return this.collector.withAiSource(sourceId, async (input, client) => {
      const rows = await this.rows(jobId, client);
      const row = rows.find((item) => item.id === id);
      if (!row) throw new NotFoundException('AI_CANDIDATE_NOT_FOUND');
      if (row.intake_decision) throw new ConflictException('AI_CANDIDATE_REJECTED');
      if (row.submission_id) {
        if (!intake || !await this.db.one("SELECT 1 FROM place_submissions WHERE id=$1 AND status='PENDING' FOR UPDATE", [row.submission_id], client)) {
          throw new ConflictException('AI_CANDIDATE_SUBMITTED');
        }
      }
      if ((row.edited_at?.toISOString() ?? null) !== expectedEditedAt) throw new ConflictException('AI_EDIT_CONFLICT');
      const edit = validateHumanEdit(draftInput, row.original.draft);
      const saved = await this.db.one<CandidateRow>(
        'UPDATE ai_extraction_candidates SET edited=$2, edited_by=$3, edited_at=clock_timestamp() WHERE id=$1 RETURNING *',
        [id, edit, actor], client,
      );
      const candidates = await this.analyzeCandidates(rows.map((item) => item.id === id ? saved! : item), input, client);
      const candidate = candidates.find((item) => item.id === id)!;
      if (row.submission_id) {
        const matches = await this.intakeMatches(candidate, row.submission_id, client);
        await this.db.query("UPDATE place_submissions SET payload=payload || $2::jsonb WHERE id=$1",
          [row.submission_id, { ...this.reviewPayload(jobId, input, candidate), intakeMatches: matches }], client);
        await this.db.query("UPDATE studio_food_cases SET revision=revision+1 WHERE id=$1", [row.submission_id], client);
        await this.db.query("INSERT INTO moderation_logs(admin_id,target_type,target_id,action) VALUES($1,'submission',$2,'edit_extraction')",
          [actor, row.submission_id], client);
      }
      return candidate;
    });
  }

  async submit(jobId: string, ids: string[], actor: string, stageIncomplete = false) {
    const job = await this.getJob(jobId);
    return this.collector.withAiSource(job.source_id, async (input, client) => {
      const rows = await this.rows(jobId, client);
      const candidates = await this.analyzeCandidates(rows, input, client);
      const selected = ids.map((id) => candidates.find((candidate) => candidate.id === id && !rows.find((row) => row.id === id)?.intake_decision));
      if (selected.some((item) => !item || (!stageIncomplete && !item.canSubmit && !item.submissionId))) {
        throw new BadRequestException('AI_CANDIDATE_INELIGIBLE');
      }
      return this.stageCandidates(jobId, input, selected as ExtractedCandidate[], actor, client, stageIncomplete);
    });
  }

  private async stageCandidates(jobId: string, input: FoodExtractionInput, candidates: ExtractedCandidate[],
    actor: string, client: PoolClient, includeMatches: boolean) {
    const saved: Array<{ candidateId: string; submissionId: string }> = [];
    for (const candidate of candidates) {
      const submissionId = candidate.submissionId ?? await this.submissions.stageExtraction(
        actor, this.reviewPayload(jobId, input, candidate), client,
      );
      if (!candidate.submissionId) {
        await this.db.query('UPDATE ai_extraction_candidates SET submission_id=$2 WHERE id=$1', [candidate.id, submissionId], client);
        if (includeMatches) {
          const matches = await this.intakeMatches(candidate, submissionId, client);
          await this.db.query("UPDATE place_submissions SET payload=payload || $2::jsonb WHERE id=$1",
            [submissionId, { intakeMatches: matches }], client);
        }
      }
      saved.push({ candidateId: candidate.id, submissionId });
    }
    return saved;
  }

  async intakeMatches(candidate: ExtractedCandidate, caseId?: string, client?: PoolClient) {
    const { fields } = candidate.edited ?? candidate.original;
    const find = (c: PoolClient) => findFoodMatches(this.db, c, {
      id: caseId ?? '00000000-0000-0000-0000-000000000000',
      name: fields.name, aliases: fields.aliases, address: fields.address, point: null,
    });
    return client ? find(client) : this.db.tx(find);
  }

  async rejectIntake(jobId: string, id: string, actor: string) {
    const job = await this.getJob(jobId);
    if (!job.prompt_version.startsWith('intake-')) throw new NotFoundException('AI_JOB_NOT_FOUND');
    await this.collector.withAiSource(job.source_id, async (_input, client) => {
      const row = (await this.rows(jobId, client)).find((item) => item.id === id);
      if (!row) throw new NotFoundException('AI_CANDIDATE_NOT_FOUND');
      if (row.submission_id) throw new ConflictException('INTAKE_USE_SHARED_REVIEW');
      await this.db.query(
        "UPDATE ai_extraction_candidates SET intake_decision='rejected',intake_decided_by=$2,intake_decided_at=now() WHERE id=$1 AND intake_decision IS NULL",
        [id, actor], client,
      );
    });
  }

  private reviewPayload(jobId: string, input: FoodExtractionInput, candidate: ExtractedCandidate) {
    const draft = candidate.edited ?? candidate.original;
    const { raw: _raw, sourceUrl: _url, ...normalized } = candidate.normalized;
    return {
      type: 'ai_extraction', sourceId: input.sourceId, extractionJobId: jobId, candidateId: candidate.id,
      name: draft.fields.name, suggestedName: candidate.suggestedName, draft, normalized, evidence: candidate.evidence,
      localRelevance: candidate.localRelevance, conflicts: candidate.conflictingFields, duplicates: candidate.duplicates,
    };
  }

  private async analyzeCandidates(rows: CandidateRow[], input: FoodExtractionInput, client: PoolClient): Promise<ExtractedCandidate[]> {
    if (!rows.length) return [];
    const imports = this.imports.dryRun({
      fileName: 'ai-extraction.json', fileType: 'json',
      content: JSON.stringify(rows.map((row) => toImportRow(row.edited ?? row.original.draft, input.sourceUrl))),
    });
    const candidates: ExtractedCandidate[] = [];
    for (const [index, row] of rows.entries()) {
      const draft = row.edited ?? row.original.draft;
      const normalized = imports.rows[index];
      const category = draft.fields.category;
      if (category && !normalized.dishType) normalized.issues.push({
        code: 'AI_CATEGORY_UNKNOWN', field: 'dish_type', rowNumber: index + 1,
        severity: 'warning', message: 'Danh mục món ăn chưa được ánh xạ.',
      });
      const name = draft.fields.name;
      const sourceLead = rows.length === 1 && row.original.extractionMethod === 'source-address-line' ? input.cleanedText : undefined;
      const suggestedName = name ? undefined : suggestDishName(row.original, sourceLead);
      const duplicates = name ? await this.places.findExtractionDuplicates(name, draft.fields.address, client) : [];
      const verificationFields = [
        ...draft.verificationFields,
        ...(category && !normalized.dishType && categoryKey(category) ? ['category' as const] : []),
      ];
      const checkedDraft = { ...draft, verificationFields: [...new Set(verificationFields)] };
      candidates.push({
        id: row.id, suggestedName, original: row.edited ? row.original.draft : checkedDraft,
        edited: row.edited ? checkedDraft : null, editedAt: row.edited_at?.toISOString() ?? null,
        evidence: row.original.evidence, conflictingFields: row.original.conflicts,
        extractionMethod: row.original.extractionMethod,
        localRelevance: this.collector.assessExtractionRelevance(
          normalizeVi(name ?? '') === normalizeVi(row.original.draft.fields.name ?? '') ? row.original.local : {},
        ),
        normalized, duplicates, submissionId: row.submission_id,
        canSubmit: !row.submission_id && !row.intake_decision && Boolean(name && name.length >= 2) &&
          !normalized.issues.some((issue) => issue.severity === 'error' && issue.code !== 'REQUIRED_ADDRESS'),
      });
    }
    return candidates;
  }

  private async getJob(id: string) {
    const row = await this.db.one<JobRow>('SELECT * FROM ai_extraction_jobs WHERE id=$1', [id]);
    if (!row) throw new NotFoundException('AI_JOB_NOT_FOUND');
    return row;
  }

  private async locate(id: string) {
    const found = await this.db.one<{ jobId: string; sourceId: string }>(
      'SELECT j.id AS "jobId", j.source_id AS "sourceId" FROM ai_extraction_candidates c JOIN ai_extraction_jobs j ON j.id=c.job_id WHERE c.id=$1', [id],
    );
    if (!found) throw new NotFoundException('AI_CANDIDATE_NOT_FOUND');
    return found;
  }

  private rows(jobId: string, client: PoolClient) {
    return this.db.query<CandidateRow>('SELECT * FROM ai_extraction_candidates WHERE job_id=$1 ORDER BY position', [jobId], client);
  }
}
