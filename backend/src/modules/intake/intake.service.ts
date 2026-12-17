import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FoodExtractionResult, SourceContent } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';
import { cleanText, digest, identifyUrl, searchKey } from '../collector/collector-policy';
import { FetchPolicyError, WebsiteProvider } from '../collector/website-provider';
import { FoodExtractionService } from '../extraction/extraction.service';
import { ExtractionError } from '../extraction/extraction.validation';
import { IntakeAi, canFallBack, pausedForQuota } from './intake-ai';
import type { DiscoverySettingsDto, IntakeEditDto, TikTokBatchDto } from './intake.dto';
import { articleSections, boundedInt, discoveryAreas, discoveryDishes, discoveryQueries, indexLinks, relevantArticle, sourceFor, tiktokUrl, type DiscoverySettings } from './intake-policy';
import { IntakeSearch } from './intake-search';
import { TikTokEmbedProvider, type TikTokMetadata } from './tiktok-provider';
import type { TikTokPhoto } from './tiktok-public-video';

type Kind = 'tiktok' | 'discovery';
type JobKind = 'tiktok' | 'discovery-index' | 'discovery-article';
type RunState = 'active' | 'paused' | 'stopped' | 'closed';
type State = 'queued' | 'running' | 'completed' | 'blocked' | 'failed' | 'cancelled';
export interface Run {
  id: string; kind: Kind; state: RunState; actor_id: string; cycle: string | null;
  settings: DiscoverySettings | { basis: string }; created_at: Date;
}
interface JobPayload {
  url?: string; videoId?: string; postKind?: 'video' | 'photo'; metadata?: TikTokMetadata; query?: string; depth?: number;
  refresh?: string; metrics?: Record<string, number>; found?: number; title?: string; submittedTitle?: string; host?: string;
  tiktokText?: string; textSupplied?: boolean; verifyTikTok?: boolean;
}
export interface Job {
  id: string; intake_run_id: string; kind: JobKind; target_key: string; actor_id: string; payload: JobPayload;
  state: State; attempts: number; source_id: string | null; extraction_job_id: string | null; result_code: string | null;
  created_at: Date; updated_at: Date;
}
interface Outcome {
  state: State; code: string; source?: string; extraction?: string; retry?: boolean; delay?: number;
}
interface SettingsRow { revision: number; settings: DiscoverySettings; actor_id: string; cycle: string; next_at: Date | null }
const maxAttempts = 3;
const transient = new Set(['AI_BUSY','DATABASE_UNAVAILABLE','TIKTOK_RATE_LIMITED','INTAKE_INTERRUPTED','INTAKE_NETWORK_FAILURE']);
const unavailableModels = new Set(['AI_NOT_CONFIGURED','OLLAMA_UNAVAILABLE','OLLAMA_MODEL_UNAVAILABLE','AI_PROVIDER_UNAUTHORIZED','AI_PROVIDER_FORBIDDEN','AI_PROVIDER_MODEL_NOT_FOUND']);
const reviewable = new Set(['TIKTOK_VIDEO_NEEDED','TIKTOK_METADATA_UNAVAILABLE']);
const advisory = 'SELECT pg_advisory_xact_lock(38907,2)';
const eligibleAdmin = "(SELECT 1 FROM users u WHERE u.id=q.actor_id AND u.role='ADMIN' AND u.status='ACTIVE')";
const jobCols = 'id,intake_run_id,kind,target_key,actor_id,payload,state,attempts,source_id,extraction_job_id,result_code,created_at,updated_at';

@Injectable()
export class IntakeService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(IntakeService.name);
  private timer?: NodeJS.Timeout;
  private readonly pending = new Set<Promise<unknown>>();
  private ticking = false;
  private closing = false;
  readonly maxBatch: number;
  readonly defaultBatch: number;
  readonly tiktokConcurrency: number;
  readonly scheduleAllowed: boolean;
  private readonly defaultSettings: DiscoverySettings;

  constructor(private readonly db: Db, config: ConfigService, private readonly collector: CollectorService,
    private readonly website: WebsiteProvider, private readonly extraction: FoodExtractionService, private readonly ai: IntakeAi,
    private readonly search: IntakeSearch, private readonly tiktok: TikTokEmbedProvider) {
    this.maxBatch = boundedInt(config.get('AI_MAX_BATCH_SIZE'), 20, 1, 20);
    this.defaultBatch = Math.min(10, this.maxBatch);
    this.tiktokConcurrency = boundedInt(config.get('AI_MAX_CONCURRENT_JOBS'), 2, 1, 2);
    this.scheduleAllowed = config.get('AUTO_DISCOVERY_ENABLED') === 'true';
    const provider = config.get<string>('WEB_AI_PROVIDER');
    this.defaultSettings = { enabled: false, intervalMinutes: boundedInt(config.get('AUTO_DISCOVERY_SCHEDULE'), 120, 15, 10080),
      queries: 3, maxArticles: 15, concurrency: boundedInt(config.get('WEB_MAX_CONCURRENT_JOBS'), 1, 1, 4),
      areas: discoveryAreas, dishes: discoveryDishes, sources: [], provider: provider === 'auto' || provider === 'gemini' ? provider : 'local' };
  }

  onModuleInit() {
    this.timer = setInterval(() => {
      if (this.closing || this.ticking) return;
      this.ticking = true;
      this.background(this.tick().finally(() => { this.ticking = false; }));
    }, 2500);
    this.timer.unref();
  }

  async onModuleDestroy() {
    this.closing = true;
    clearInterval(this.timer);
    await Promise.allSettled(this.pending);
  }

  private background(task: Promise<unknown>) {
    this.pending.add(task);
    void task.catch(() => this.log.warn('INTAKE_WORKER_CYCLE_FAILED')).finally(() => this.pending.delete(task));
  }

  async overview(kind: Kind) {
    const [runs, row, cooldown] = await Promise.all([
      this.db.query<Run>('SELECT id,kind,state,created_at FROM studio_intake_runs WHERE kind=$1 ORDER BY created_at DESC LIMIT 15', [kind]),
      kind === 'discovery' ? this.settings() : null,
      this.ai.cooldown(),
    ]);
    return { runs, settings: row ? { ...row.settings, revision: row.revision, nextAt: row.next_at } : null, cooldown,
      geminiConfigured: this.ai.geminiConfigured, localModel: this.ai.localModel, searxngConfigured: Boolean(this.search.base),
      scheduleAllowed: this.scheduleAllowed, defaultBatch: this.defaultBatch, maxBatch: this.maxBatch,
      interactiveVerification: kind === 'tiktok' && this.ai.geminiConfigured && this.tiktok.interactiveVerification };
  }

  async health() {
    const [ollama, searxng] = await Promise.all([
      this.search.health(this.ai.localBase, '/api/tags'), this.search.health(this.search.base, '/healthz'),
    ]);
    return { ollama, searxng };
  }

  async createTikTok(dto: TikTokBatchDto, actor: string) {
    const lines = dto.links.split(/\r?\n/).flatMap((line, index) => {
      const url = line.trim();
      const title = cleanText(dto.titles?.[index] ?? '').replace(/\s+/g, ' ');
      return url ? [{ url, title: title || undefined, number: index + 1 }] : [];
    });
    if (!lines.length || lines.length > this.maxBatch) throw new BadRequestException('TIKTOK_BATCH_LIMIT');
    if (dto.basis.trim().length < 3) throw new BadRequestException('RIGHTS_BASIS_REQUIRED');
    const valid = new Map<string, NonNullable<ReturnType<typeof tiktokUrl>> & { title?: string }>();
    const invalid: number[] = [];
    let duplicates = 0;
    lines.forEach((line) => {
      const item = tiktokUrl(line.url);
      if (!item) invalid.push(line.number);
      else if (valid.has(item.id ?? item.url)) duplicates++;
      else valid.set(item.id ?? item.url, { ...item, title: line.title });
    });
    if (!valid.size) throw new BadRequestException('TIKTOK_NO_VALID_URL');
    return this.db.tx(async (c) => {
      const run = (await this.db.one<Run>("INSERT INTO studio_intake_runs(kind,settings,actor_id) VALUES('tiktok',$1,$2) RETURNING *",
        [{ basis: dto.basis.trim() }, actor], c))!;
      for (const [key, item] of valid) {
        if (!await this.enqueue(c, run, 'tiktok', key, {
          url: item.url, videoId: item.id ?? undefined, postKind: item.kind ?? undefined, title: item.title, submittedTitle: item.title,
        })) duplicates++;
      }
      return { id: run.id, invalid, duplicates };
    });
  }

  private async settings(client?: PoolClient): Promise<SettingsRow> {
    return await this.db.one<SettingsRow>('SELECT * FROM studio_discovery_settings WHERE id', [], client)
      ?? { revision: 0, settings: this.defaultSettings, actor_id: '', cycle: '0', next_at: null };
  }

  async saveSettings(dto: DiscoverySettingsDto, actor: string) {
    const { revision, ...raw } = dto;
    if (raw.enabled && !this.scheduleAllowed) throw new ConflictException('DISCOVERY_SCHEDULER_DISABLED');
    const settings = { ...raw, dishes: [...new Set(raw.dishes.map((s) => s.trim()).filter((s) => s.length >= 2))],
      areas: [...new Set(raw.areas.map((s) => s.trim()).filter((s) => s.length >= 2))], model: raw.model?.trim(),
      sources: raw.sources.map((s) => ({ ...s, host: s.host.trim().toLowerCase(), basis: s.basis.trim() })) };
    if (!settings.dishes.length || !settings.areas.length || (settings.model && !/^[\w./:-]+$/.test(settings.model)) ||
        new Set(settings.sources.map((s) => s.host)).size !== settings.sources.length) throw new BadRequestException('DISCOVERY_SETTINGS_INVALID');
    for (const source of settings.sources) {
      const active = { ...source, enabled: true };
      if (!/^[a-z0-9.-]+$/.test(source.host) || !sourceFor('https://' + source.host, [active]) || source.basis.length < 3 ||
          source.indexes.some((url) => !sourceFor(url, [active]))) throw new BadRequestException('DISCOVERY_SOURCE_INVALID');
      source.indexes = [...new Set(source.indexes.map((url) => sourceFor(url, [active])!.url))];
    }
    return this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const current = await this.settings(c);
      if (revision !== current.revision) throw new ConflictException('DISCOVERY_SETTINGS_CHANGED');
      await this.db.query(`INSERT INTO studio_discovery_settings(settings,actor_id,revision,next_at)
        VALUES($1,$2,1,CASE WHEN $3 THEN now()+make_interval(mins=>$4) END)
        ON CONFLICT(id) DO UPDATE SET settings=EXCLUDED.settings,actor_id=EXCLUDED.actor_id,revision=studio_discovery_settings.revision+1,
        next_at=EXCLUDED.next_at`, [settings, actor, settings.enabled, settings.intervalMinutes], c);
      return { ...settings, revision: revision + 1 };
    });
  }

  async startDiscovery(actor: string) {
    return this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      return this.enqueueDiscovery(c, await this.settings(c), actor);
    });
  }

  private async enqueueDiscovery(c: PoolClient, row: SettingsRow, actor: string) {
    const settings = row.settings;
    const sources = settings.sources.filter((source) => source.enabled);
    if (!sources.length) throw new BadRequestException('DISCOVERY_NO_APPROVED_SOURCES');
    const run = await this.db.one<Run>(`INSERT INTO studio_intake_runs(kind,settings,actor_id,cycle)
      VALUES('discovery',$1,$2,$3) ON CONFLICT DO NOTHING RETURNING *`, [settings, actor, row.cycle], c);
    if (!run) throw new ConflictException('DISCOVERY_RUN_ACTIVE');
    await this.db.query('UPDATE studio_discovery_settings SET cycle=cycle+1 WHERE id', [], c);
    if (this.search.base) {
      const known = await this.db.query<{ address: string; dishes: string }>(
        "SELECT concat_ws(' ',address,district) AS address, concat_ws(' ',name,signature_dish,dish_type) AS dishes FROM food_places WHERE status='APPROVED' AND NOT is_demo ORDER BY id LIMIT 2000", [], c);
      const prioritize = (terms: string[], field: 'address' | 'dishes') => {
        const knownTerms = known.map((place) => searchKey(place[field]));
        return terms.map((value) => ({ value, count: knownTerms.filter((term) => term.includes(searchKey(value))).length }))
          .sort((a, b) => a.count - b.count).map((item) => item.value);
      };
      for (const query of discoveryQueries(Number(row.cycle), prioritize(settings.dishes, 'dishes'), prioritize(settings.areas, 'address'), settings.queries)) {
        await this.enqueue(c, run, 'discovery-index', query, { query });
      }
    }
    for (const source of sources) {
      const indexes = [...new Set([...(source.indexes.length ? source.indexes : ['https://' + source.host + '/'])])];
      for (const url of indexes) await this.enqueue(c, run, 'discovery-index', url, { url, depth: 0, host: source.host });
    }
    return { id: run.id };
  }

  async runDetail(id: string) {
    const run = await this.run(id);
    const cooldown = await this.ai.cooldown();
    const jobs = await this.db.query<Job & {
      originalJob: { id: string; runId: string } | null;
      reviews: Array<{ id: string; submissionId: string | null; status: string; reviewedAt: Date | null }>;
      suspected: number;
    }>(
      `SELECT q.id,q.kind,q.state,q.attempts,q.result_code,q.created_at,q.updated_at,q.extraction_job_id,
       jsonb_build_object('url',q.payload->'url','videoId',q.payload->'videoId','postKind',q.payload->'postKind','title',q.payload->'title','thumbnail',q.payload#>'{metadata,thumbnail}',
         'metrics',q.payload->'metrics','query',q.payload->'query','found',q.payload->'found') AS payload,
       CASE WHEN original.id IS NOT NULL THEN jsonb_build_object('id',original.id,'runId',original.intake_run_id) END AS "originalJob",
       coalesce(reviews.items,'[]'::jsonb) AS reviews, coalesce(reviews.suspected,0) AS suspected
       FROM studio_collection_queue q
       LEFT JOIN studio_tiktok_videos v ON q.result_code='TIKTOK_DUPLICATE' AND v.video_id=q.payload->>'videoId'
       LEFT JOIN studio_collection_queue original ON original.id=v.latest_job_id AND original.id<>q.id
       LEFT JOIN LATERAL (
       SELECT jsonb_agg(jsonb_build_object('id',a.id,'submissionId',s.id,'status',coalesce(s.status::text,upper(a.intake_decision),'DRAFT'),
         'reviewedAt',coalesce(s.reviewed_at,a.intake_decided_at)) ORDER BY a.position) AS items,
         count(*) FILTER (WHERE coalesce(jsonb_array_length(s.payload->'duplicates'),0)>0
           OR coalesce(jsonb_array_length(s.payload->'intakeMatches'),0)>0)::int AS suspected
       FROM ai_extraction_candidates a LEFT JOIN place_submissions s ON s.id=a.submission_id WHERE a.job_id=q.extraction_job_id
       ) reviews ON true WHERE q.intake_run_id=$1 ORDER BY q.created_at,q.id LIMIT 150`, [id]);
    return { id, kind: run.kind, state: run.state, createdAt: run.created_at, jobs, cooldown };
  }

  private async run(id: string, c?: PoolClient) {
    const run = await this.db.one<Run>('SELECT * FROM studio_intake_runs WHERE id=$1', [id], c);
    if (!run) throw new NotFoundException('INTAKE_RUN_NOT_FOUND');
    return run;
  }

  async action(id: string, action: 'pause' | 'resume' | 'stop' | 'close', actor: string) {
    await this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const run = await this.run(id, c);
      if (action === 'close') {
        if (run.kind !== 'tiktok') throw new BadRequestException('INTAKE_CLOSE_TIKTOK_ONLY');
        const unfinished = await this.db.one(`SELECT 1 FROM studio_collection_queue q WHERE q.intake_run_id=$1 AND
          (q.state IN ('queued','running') OR (q.result_code IN ('READY_FOR_REVIEW','TIKTOK_VIDEO_NEEDED','TIKTOK_METADATA_UNAVAILABLE','TIKTOK_PHOTOS_UNAVAILABLE','TIKTOK_ACCESS_VERIFICATION_REQUIRED')
             AND q.payload->>'videoId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM studio_tiktok_videos v WHERE v.latest_job_id=q.id AND v.reviewed_at IS NOT NULL))
           AND (q.extraction_job_id IS NULL OR NOT EXISTS (SELECT 1 FROM ai_extraction_candidates a WHERE a.job_id=q.extraction_job_id) OR EXISTS (SELECT 1 FROM ai_extraction_candidates a LEFT JOIN place_submissions s ON s.id=a.submission_id
             WHERE a.job_id=q.extraction_job_id AND a.intake_decision IS NULL AND (s.id IS NULL OR s.status='PENDING')))) LIMIT 1`, [id], c);
        if (unfinished) throw new ConflictException('INTAKE_REVIEW_INCOMPLETE');
        await this.markReviewed(c, id, actor);
      } else if (run.state === 'closed' || run.state === 'stopped') throw new ConflictException('INTAKE_RUN_TERMINAL');
      const state = { pause: 'paused', resume: 'active', stop: 'stopped', close: 'closed' }[action];
      await this.db.query("UPDATE studio_intake_runs SET state=$2,closed_at=CASE WHEN $2 IN ('closed','stopped') THEN now() END WHERE id=$1", [id, state], c);
      if (action === 'stop') await this.db.query(
        "UPDATE studio_collection_queue SET state='cancelled',updated_at=now(),result_code='INTAKE_STOPPED' WHERE intake_run_id=$1 AND state='queued'", [id], c);
      if (action === 'stop' && run.kind === 'discovery') {
        await this.db.query("UPDATE studio_discovery_settings SET settings=jsonb_set(settings,'{enabled}','false'),revision=revision+1,next_at=NULL WHERE id", [], c);
      }
    });
    return this.runDetail(id);
  }

  async candidates(id: string) {
    const job = await this.job(id);
    if (!job.extraction_job_id) throw new NotFoundException('AI_JOB_NOT_FOUND');
    const result = await this.extraction.detail(job.extraction_job_id);
    const candidates = [];
    for (const candidate of result.candidates) {
      const matches = await this.extraction.intakeMatches(candidate, candidate.submissionId ?? undefined);
      candidates.push({ ...candidate, matches });
    }
    return { ...result, candidates };
  }

  async editCandidate(id: string, candidate: string, dto: IntakeEditDto, actor: string) {
    const job = await this.job(id);
    await this.requireCandidate(job, candidate);
    return this.extraction.edit(candidate, actor, dto.draft, dto.expectedEditedAt ?? null, true);
  }

  async decide(id: string, candidate: string, action: 'review' | 'reject', actor: string) {
    const job = await this.job(id);
    const extractionId = await this.requireCandidate(job, candidate);
    if (action === 'reject') {
      await this.extraction.rejectIntake(extractionId, candidate, actor);
      await this.db.tx((c) => this.markReviewed(c, job.intake_run_id, actor));
      return { submissionId: null };
    }
    const result = await this.extraction.submit(extractionId, [candidate], actor, true);
    return { submissionId: result[0].submissionId };
  }

  async dismissVideo(id: string, actor: string) {
    const job = await this.job(id);
    if (job.kind !== 'tiktok' || !job.payload.videoId || !['blocked','completed','failed'].includes(job.state)) {
      throw new ConflictException('TIKTOK_DISMISS_UNAVAILABLE');
    }
    return this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      if (!await this.db.one(`UPDATE studio_tiktok_videos v SET reviewed_at=now(),reviewed_by=$2
        FROM studio_collection_queue q WHERE v.latest_job_id=q.id AND q.id=$1 AND q.state IN ('blocked','completed','failed')
        AND NOT EXISTS(SELECT 1 FROM ai_extraction_candidates a WHERE a.job_id=q.extraction_job_id) RETURNING v.video_id`, [id, actor], c)) throw new ConflictException('TIKTOK_ALREADY_PROCESSED');
      await this.db.query("UPDATE studio_collection_queue SET result_code='TIKTOK_REJECTED',state='completed',updated_at=now() WHERE id=$1", [id], c);
      await this.event(c, id, 'rejected', 'TIKTOK_REJECTED', actor);
      return { id };
    });
  }

  async retry(id: string, actor: string, tiktokText?: string, verifyTikTok = false) {
    const text = tiktokText == null ? undefined : cleanText(tiktokText);
    if (text !== undefined && text.length < 3) throw new BadRequestException('TIKTOK_TEXT_REQUIRED');
    if (text && verifyTikTok) throw new BadRequestException('TIKTOK_VERIFICATION_UNAVAILABLE');
    return this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const job = await this.job(id, c);
      const run = await this.run(job.intake_run_id, c);
      if (run.state === 'stopped' || (run.state === 'closed' && run.kind === 'tiktok') ||
          !['completed','failed','blocked'].includes(job.state) ||
          ['TIKTOK_REJECTED','TIKTOK_DUPLICATE','DISCOVERY_DUPLICATE'].includes(job.result_code ?? '')) throw new ConflictException('INTAKE_RETRY_UNAVAILABLE');
      if (text !== undefined && (job.kind !== 'tiktok' || run.state !== 'active' || !job.payload.videoId ||
          job.result_code !== 'TIKTOK_METADATA_UNAVAILABLE')) throw new ConflictException('TIKTOK_TEXT_UNAVAILABLE');
      if (verifyTikTok && (!this.tiktok.interactiveVerification || !this.ai.geminiConfigured || job.kind !== 'tiktok' ||
          job.payload.postKind !== 'photo' || run.state !== 'active' || job.result_code !== 'TIKTOK_ACCESS_VERIFICATION_REQUIRED')) {
        throw new ConflictException('TIKTOK_VERIFICATION_UNAVAILABLE');
      }
      if (job.extraction_job_id && await this.db.one(
        'SELECT 1 FROM ai_extraction_candidates WHERE job_id=$1 AND (submission_id IS NOT NULL OR intake_decision IS NOT NULL) LIMIT 1',
        [job.extraction_job_id], c,
      )) throw new ConflictException('INTAKE_REVIEW_ALREADY_STARTED');
      const saved = await this.db.one(`UPDATE studio_collection_queue q SET state='queued',attempts=0,next_at=now(),
        actor_id=$2,updated_at=now(),result_code=NULL,payload=(payload-'metadata'-'verifyTikTok')||jsonb_build_object('refresh',gen_random_uuid())||$3::jsonb
        WHERE q.id=$1 AND NOT EXISTS (SELECT 1 FROM studio_collection_queue a WHERE a.kind=q.kind AND a.target_key=q.target_key
          AND a.id<>q.id AND a.state IN ('queued','running')) RETURNING q.id`, [id, actor, text ? { tiktokText: text } : verifyTikTok ? { verifyTikTok: true } : {}], c);
      if (!saved) throw new ConflictException('INTAKE_DUPLICATE_ACTIVE');
      if (run.state === 'closed') await this.db.query("UPDATE studio_intake_runs SET state='active',closed_at=NULL WHERE id=$1", [run.id], c);
      await this.event(c, id, verifyTikTok ? 'verify_tiktok_access' : text ? 'supply_tiktok_text' : 'retry', null, actor);
      return { id };
    });
  }

  async upload(id: string, video: Buffer, actor: string) {
    if (!this.ai.geminiConfigured) throw new ConflictException('AI_NOT_CONFIGURED');
    const job = await this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const current = await this.job(id, c);
      const run = await this.run(current.intake_run_id, c);
      if (current.kind !== 'tiktok' || current.payload.postKind === 'photo' || run.state !== 'active' || !current.payload.videoId ||
          (!reviewable.has(current.result_code ?? '') && !current.result_code?.startsWith('AI_') && current.result_code !== 'TIKTOK_TRANSCRIPT_EMPTY') || !['blocked','completed','failed'].includes(current.state)) throw new ConflictException('TIKTOK_UPLOAD_UNAVAILABLE');
      if (await this.db.one(`SELECT 1 FROM studio_tiktok_videos WHERE latest_job_id=$1 AND reviewed_at IS NOT NULL
         UNION ALL SELECT 1 FROM ai_extraction_candidates WHERE job_id=$2 AND (submission_id IS NOT NULL OR intake_decision IS NOT NULL)`,
      [id, current.extraction_job_id], c)) throw new ConflictException('INTAKE_REVIEW_ALREADY_STARTED');
      const active = await this.db.one<{ count: number }>("SELECT count(*)::int AS count FROM studio_collection_queue WHERE kind='tiktok' AND state='running'", [], c);
      if (active!.count >= this.tiktokConcurrency) throw new ConflictException('AI_BUSY');
      const saved = (await this.db.one<Job>(`UPDATE studio_collection_queue SET state='running',result_code='TIKTOK_UPLOADING',
         attempts=attempts+1,started_at=now(),updated_at=now() WHERE id=$1 RETURNING ${jobCols}`, [id], c))!;
      await this.event(c, id, 'upload', null, actor);
      return saved;
    });
    const start = Date.now();
    try {
      const stored = job.source_id ? await this.collector.handoff(job.source_id) : undefined;
      const transcript = await this.ai.transcribe(video, job.payload.submittedTitle);
      if (!transcript) throw new ExtractionError('TIKTOK_TRANSCRIPT_EMPTY');
      const run = await this.run(job.intake_run_id);
      if (run.state !== 'active') throw new ConflictException('INTAKE_RUN_TERMINAL');
      const text = job.payload.tiktokText ?? (job.payload.textSupplied ? stored?.cleanedText : undefined);
      const source = await this.saveTikTokSource(run, job.payload.url!, this.tiktokContent({ ...job.payload, tiktokText: text }, transcript));
      if (source.transcript !== transcript) throw new ConflictException('TIKTOK_EXISTING_SOURCE_CHANGED');
      await this.db.query(`UPDATE studio_collection_queue SET state='queued',attempts=0,next_at=now(),result_code=NULL,updated_at=now(),
        source_id=$3,payload=payload||$4 WHERE id=$1 AND state='running' AND attempts=$2`,
      [id, job.attempts, source.id, { metrics: { ...job.payload.metrics, videoAnalysisMs: Date.now() - start } }]);
      return { id };
    } catch (error) {
      const code = this.failure(error).code;
      await this.db.query(`UPDATE studio_collection_queue SET state='blocked',result_code=$3,updated_at=now()
        WHERE id=$1 AND state='running' AND attempts=$2`, [id, job.attempts, code]);
      throw new ConflictException(code);
    }
  }

  private async requireCandidate(job: Job, candidate: string) {
    if (!job.extraction_job_id || !await this.db.one('SELECT 1 FROM ai_extraction_candidates WHERE id=$1 AND job_id=$2',
      [candidate, job.extraction_job_id])) throw new NotFoundException('AI_CANDIDATE_NOT_FOUND');
    return job.extraction_job_id;
  }

  private async job(id: string, c?: PoolClient) {
    const job = await this.db.one<Job>(`SELECT ${jobCols} FROM studio_collection_queue WHERE id=$1 AND intake_run_id IS NOT NULL`, [id], c);
    if (!job) throw new NotFoundException('INTAKE_JOB_NOT_FOUND');
    return job;
  }

  private async enqueue(c: PoolClient, run: Run, kind: JobKind, target: string, payload: JobPayload) {
    return this.db.one<Job>(
      `INSERT INTO studio_collection_queue(intake_run_id,job_key,kind,target_key,payload,actor_id)
        VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id`,
      [run.id, run.id + ':' + kind + ':' + digest(target), kind, target, payload, run.actor_id], c);
  }

  private async event(c: PoolClient, id: string, action: string, code?: string | null, actor?: string) {
    await this.db.query('INSERT INTO studio_collection_activity(queue_id,action,code,actor_id) VALUES($1,$2,$3,$4)', [id, action, code, actor], c);
  }

  private async markReviewed(c: PoolClient, run: string, actor?: string) {
    await this.db.query(`UPDATE studio_tiktok_videos v SET reviewed_at=now(),
      reviewed_by=coalesce((SELECT coalesce(s.reviewed_by,a.intake_decided_by) FROM ai_extraction_candidates a
        LEFT JOIN place_submissions s ON s.id=a.submission_id WHERE a.job_id=q.extraction_job_id
        ORDER BY coalesce(s.reviewed_at,a.intake_decided_at) DESC NULLS LAST LIMIT 1),$2)
      FROM studio_collection_queue q WHERE v.latest_job_id=q.id AND q.intake_run_id=$1 AND v.reviewed_at IS NULL
        AND q.state IN ('completed','blocked')
        AND EXISTS (SELECT 1 FROM ai_extraction_candidates a WHERE a.job_id=q.extraction_job_id)
        AND NOT EXISTS (SELECT 1 FROM ai_extraction_candidates a LEFT JOIN place_submissions s ON s.id=a.submission_id
          WHERE a.job_id=q.extraction_job_id AND a.intake_decision IS NULL AND (s.id IS NULL OR s.status='PENDING'))`, [run, actor], c);
  }

  private async tick() {
    const jobs = await this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      await this.db.query(`UPDATE studio_collection_queue q SET state=CASE
        WHEN r.state IN ('closed','stopped') THEN 'cancelled' WHEN q.attempts<$1 THEN 'queued' ELSE 'failed' END,
        result_code=CASE WHEN q.result_code='TIKTOK_UPLOADING' THEN 'TIKTOK_METADATA_UNAVAILABLE' ELSE 'INTAKE_INTERRUPTED' END,
        next_at=now(),updated_at=now() FROM studio_intake_runs r
        WHERE q.intake_run_id=r.id AND q.state='running' AND q.started_at<now()-interval '4 minutes'`, [maxAttempts], c);
      await this.db.query(`UPDATE studio_collection_queue q SET state='blocked',result_code='INTAKE_ADMIN_INACTIVE',updated_at=now()
        WHERE q.intake_run_id IS NOT NULL AND q.state='queued' AND NOT EXISTS ${eligibleAdmin}`, [], c);
      await this.db.query(`UPDATE studio_intake_runs r SET state='closed',closed_at=now() WHERE kind='discovery' AND state='active'
        AND NOT EXISTS (SELECT 1 FROM studio_collection_queue q WHERE q.intake_run_id=r.id AND q.state IN ('queued','running'))`, [], c);
      const current = await this.settings(c);
      if (this.scheduleAllowed && current.settings.enabled && current.next_at && current.next_at.getTime() <= Date.now()) {
        const active = await this.db.one("SELECT 1 FROM studio_intake_runs WHERE kind='discovery' AND state IN ('active','paused')", [], c);
        const admin = await this.db.one("SELECT 1 FROM users WHERE id=$1 AND role='ADMIN' AND status='ACTIVE'", [current.actor_id], c);
        if (!active && admin && current.settings.sources.some((source) => source.enabled)) await this.enqueueDiscovery(c, current, current.actor_id);
        await this.db.query('UPDATE studio_discovery_settings SET next_at=now()+make_interval(mins=>$1) WHERE id', [current.settings.intervalMinutes], c);
      }
      const cooldown = await this.ai.cooldown(c);
      const slots = await this.db.one<{ video: number; web: number }>(`SELECT
        count(*) FILTER(WHERE kind='tiktok')::int AS video,count(*) FILTER(WHERE kind<>'tiktok')::int AS web
        FROM studio_collection_queue WHERE intake_run_id IS NOT NULL AND state='running'`, [], c);
      const discovery = await this.db.one<Run>("SELECT * FROM studio_intake_runs WHERE kind='discovery' AND state='active'", [], c);
      const web = (discovery?.settings as DiscoverySettings | undefined)?.concurrency ?? 0;
      const claimed: Job[] = [];
      for (const [video, limit] of [[true, this.tiktokConcurrency - slots!.video], [false, web - slots!.web]] as const) {
        if (limit <= 0 || (video && cooldown)) continue;
        const rows = await this.db.query<Job>(`UPDATE studio_collection_queue SET state='running',attempts=attempts+1,started_at=now(),updated_at=now(),result_code=NULL
          WHERE id IN (SELECT q.id FROM studio_collection_queue q JOIN studio_intake_runs r ON r.id=q.intake_run_id
          WHERE r.state='active' AND q.state='queued' AND q.next_at<=now() AND (q.kind='tiktok')=$1
            AND NOT ($3 AND q.kind='discovery-article' AND r.settings->>'provider'='gemini')
            AND NOT EXISTS (SELECT 1 FROM studio_intake_provider_limits lim WHERE lim.available_at>now()
              AND lim.provider=CASE WHEN q.payload->>'query' IS NOT NULL THEN 'searxng' ELSE concat('host:',q.payload->>'host') END)
          ORDER BY q.next_at,q.created_at,q.id LIMIT $2 FOR UPDATE OF q SKIP LOCKED)
          RETURNING ${jobCols}`, [video, limit, Boolean(cooldown)], c);
        for (const job of rows) await this.event(c, job.id, 'attempt', null, job.actor_id);
        claimed.push(...rows);
      }
      return claimed;
    });
    for (const job of jobs) this.background(this.execute(job));
  }

  private async execute(job: Job) {
    const started = Date.now();
    let result: Outcome;
    try {
      const run = await this.run(job.intake_run_id);
      result = job.kind === 'tiktok' ? await this.processTikTok(run, job)
        : job.kind === 'discovery-index' ? await this.processIndex(run, job) : await this.processArticle(job);
    } catch (error) {
      result = this.failure(error);
    }
    const seconds = Math.min(86400, Math.max(result.delay ?? 0, 20 * 2 ** (job.attempts - 1)));
    await this.db.tx(async (c) => {
      const run = await this.run(job.intake_run_id, c);
      const waitingForQuota = pausedForQuota(result.code);
      const retry = (result.retry && job.attempts < maxAttempts) || waitingForQuota;
      const state = run.state === 'stopped' ? 'cancelled' : retry ? 'queued' : result.state;
      if (['RATE_LIMITED','SEARXNG_RATE_LIMITED','ACCESS_DENIED'].includes(result.code) && (job.payload.host || job.payload.query)) {
        const key = job.payload.query ? 'searxng' : 'host:' + job.payload.host;
        const delay = result.code === 'ACCESS_DENIED' ? Math.max(seconds, 1800) : seconds;
        await this.db.query(`INSERT INTO studio_intake_provider_limits VALUES($1,now()+make_interval(secs=>$2),$3)
          ON CONFLICT(provider) DO UPDATE SET available_at=greatest(studio_intake_provider_limits.available_at,EXCLUDED.available_at),reason=EXCLUDED.reason`,
        [key, delay, result.code], c);
      }
      const changed = await this.db.one(`UPDATE studio_collection_queue SET state=$3,result_code=$4,updated_at=now(),
        next_at=now()+make_interval(secs=>$5),attempts=CASE WHEN $9 THEN greatest(attempts-1,0) ELSE attempts END,
        source_id=coalesce($6,source_id),extraction_job_id=coalesce($7,extraction_job_id),
        payload=jsonb_set(payload,'{metrics}',coalesce(payload->'metrics','{}'::jsonb)||jsonb_build_object('totalMs',$8::int))
        WHERE id=$1 AND attempts=$2 AND state='running' RETURNING id`,
      [job.id, job.attempts, state, result.code, seconds, result.source, result.extraction, Date.now() - started, waitingForQuota], c);
      if (changed) {
        await this.event(c, job.id, state, result.code, job.actor_id);
        if (job.kind === 'discovery-article' && run.state === 'active' && state !== 'queued' && unavailableModels.has(result.code)) {
          await this.db.query("UPDATE studio_intake_runs SET state='paused' WHERE id=$1 AND state='active'", [run.id], c);
        }
      }
    });
  }

  private failure(error: unknown): Outcome {
    if (error instanceof FetchPolicyError) return { state: error.retryable ? 'failed' : 'blocked', code: error.code,
      retry: error.retryable, delay: error.retryAfterSeconds };
    if (error instanceof ExtractionError) return { state: 'failed', code: error.code, retry: error.retryable };
    const code = error instanceof HttpException && /^[A-Z0-9_]+$/.test(error.message) ? error.message : 'INTAKE_NETWORK_FAILURE';
    return { state: 'failed', code, retry: transient.has(code) };
  }

  private async updatePayload(job: Job, patch: JobPayload) {
    job.payload = { ...job.payload, ...patch };
    await this.db.query("UPDATE studio_collection_queue SET payload=$3 WHERE id=$1 AND attempts=$2 AND state='running'",
      [job.id, job.attempts, job.payload]);
  }

  private async processTikTok(run: Run, job: Job): Promise<Outcome> {
    const started = Date.now();
    const { id, url, kind } = await this.tiktok.resolve(job.payload.url!);
    const reserved = await this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const prior = await this.db.one<{ latest_job_id: string; reviewed_at: Date | null }>(
        'SELECT latest_job_id,reviewed_at FROM studio_tiktok_videos WHERE video_id=$1', [id], c);
      if (prior?.reviewed_at || (prior && prior.latest_job_id !== job.id)) return false;
      if (prior) return true;
      const reviewed = await this.db.one<{ reviewed_at: Date; reviewed_by: string }>(
        `SELECT p.reviewed_at,p.reviewed_by FROM collector_sources s JOIN place_submissions p ON p.payload->>'sourceId'=s.id::text
          WHERE s.platform='tiktok' AND s.external_id=$1 AND p.status IN ('APPROVED','REJECTED') AND p.reviewed_at IS NOT NULL
          ORDER BY p.reviewed_at DESC LIMIT 1`, [id], c);
      await this.db.query('INSERT INTO studio_tiktok_videos(video_id,canonical_url,latest_job_id,reviewed_at,reviewed_by) VALUES($1,$2,$3,$4,$5)',
        [id, url, job.id, reviewed?.reviewed_at, reviewed?.reviewed_by], c);
      return !reviewed;
    });
    const interactive = kind === 'photo' && job.payload.verifyTikTok === true;
    // A verification window belongs to one explicit request, even if the worker retries.
    await this.updatePayload(job, { url, videoId: id, postKind: kind, verifyTikTok: undefined });
    if (!reserved) return { state: 'completed', code: 'TIKTOK_DUPLICATE' };
    if (!this.ai.geminiConfigured) return { state: 'blocked', code: 'AI_NOT_CONFIGURED' };
    const currentSource = job.source_id ? await this.collector.source(job.source_id) : null;
    let transcript = currentSource?.transcript;
    let metadata = job.payload.metadata;
    const storedText = job.payload.textSupplied ? currentSource?.cleanedText : undefined;
    let video: Buffer | undefined;
    let photos: TikTokPhoto[] | undefined;
    if (!transcript && !storedText && !job.payload.tiktokText) {
      if (currentSource && !currentSource.aiReady) throw new ForbiddenException('AI_NOT_ALLOWED');
      if (interactive) await this.db.query("UPDATE studio_collection_queue SET result_code='TIKTOK_VERIFYING_ACCESS' WHERE id=$1 AND state='running'", [job.id]);
      const playback = await this.tiktok.playback(url, interactive);
      if (interactive) await this.db.query("UPDATE studio_collection_queue SET result_code=NULL WHERE id=$1 AND state='running' AND result_code='TIKTOK_VERIFYING_ACCESS'", [job.id]);
      video = playback?.video;
      photos = playback?.photos;
      if (playback?.metadata.title) metadata = playback.metadata;
      if (kind === 'photo' && !photos?.length) {
        return { state: 'blocked', code: playback?.verificationRequired ? 'TIKTOK_ACCESS_VERIFICATION_REQUIRED' : 'TIKTOK_PHOTOS_UNAVAILABLE' };
      }
      if (!video && !photos?.length && !metadata) {
        try { metadata = await this.tiktok.metadata(url); }
        catch (error) {
          if ((error as FetchPolicyError)?.retryable) throw error;
        }
      }
    }
    const title = job.payload.submittedTitle || metadata?.title;
    await this.updatePayload(job, { metadata, title, metrics: { ...job.payload.metrics, metadataMs: Date.now() - started } });
    if (video || photos?.length) {
      if ((await this.run(run.id)).state !== 'active') throw new ConflictException('INTAKE_RUN_TERMINAL');
      const analyzing = Date.now();
      if (photos?.length) {
        transcript = await this.ai.transcribePhotos(photos, title);
        await this.updatePayload(job, { metrics: { ...job.payload.metrics, photoCount: photos.length, photoAnalysisMs: Date.now() - analyzing } });
      } else if (video) {
        transcript = await this.ai.transcribe(video, title);
        await this.updatePayload(job, { metrics: { ...job.payload.metrics, videoAnalysisMs: Date.now() - analyzing } });
      }
    }
    const content = this.tiktokContent(job.payload, transcript);
    if (!content.cleanedText && !transcript && !storedText) {
      if (photos?.length) return { state: 'completed', code: 'NO_RESTAURANTS' };
      return { state: 'blocked', code: video ? 'TIKTOK_TRANSCRIPT_EMPTY' : 'TIKTOK_METADATA_UNAVAILABLE' };
    }
    const source = currentSource && (currentSource.transcript || storedText) ? currentSource : await this.saveTikTokSource(run, url, content);
    if (job.payload.tiktokText) {
      if (source.cleanedText !== content.cleanedText) throw new ConflictException('TIKTOK_EXISTING_SOURCE_CHANGED');
      // Once the text has a source record, keep the content under Collector's retention rules.
      const { tiktokText: _storedText, ...payload } = job.payload;
      job.payload = { ...payload, textSupplied: true };
      await this.db.query("UPDATE studio_collection_queue SET source_id=$3,payload=$4 WHERE id=$1 AND attempts=$2 AND state='running'",
        [job.id, job.attempts, source.id, job.payload]);
    }
    const result = await this.extract(job, source.id, 'gemini', 'tiktok');
    if (result.status === 'failed' || result.status === 'permission_required' || result.status === 'processing') return this.failedExtraction(result);
    const full = result.candidates.length && result.candidates.every((item) => item.original.fields.name &&
      item.original.fields.address && item.original.menu.length && /\d/.test(item.original.fields.address));
    const suppliedText = job.payload.textSupplied;
    const mediaRead = Boolean(video || photos?.length || source.transcript);
    const code = full || ((mediaRead || suppliedText) && result.candidates.length) ? 'READY_FOR_REVIEW'
      : mediaRead ? 'NO_RESTAURANTS' : 'TIKTOK_VIDEO_NEEDED';
    if (code === 'READY_FOR_REVIEW') await this.extraction.stageForReview(result.id);
    return { state: 'completed', code, source: source.id, extraction: result.id };
  }

  private tiktokContent(payload: JobPayload, transcript?: string): SourceContent {
    const { metadata, submittedTitle, tiktokText } = payload;
    const caption = cleanText([metadata?.description || metadata?.title, metadata?.captions, tiktokText].filter(Boolean).join('\n'));
    return {
      title: submittedTitle || metadata?.title,
      cleanedText: caption || submittedTitle,
      transcript,
      pageReference: metadata?.author,
      ...(submittedTitle ? { metadata: { titleProvidedByAdmin: true } } : {}),
    };
  }

  private async saveTikTokSource(run: Run, url: string, content: SourceContent) {
    return this.collector.recordIntake('tiktok', identifyUrl(url)!, content, {
      reference: 'allowed', storage: 'allowed', ai: 'allowed', publication: 'unknown', basis: (run.settings as { basis: string }).basis,
    });
  }

  private async processIndex(run: Run, job: Job): Promise<Outcome> {
    const settings = (await this.settings()).settings;
    const sourceAllowed = (url: string) => Boolean(sourceFor(url, settings.sources));
    let entries: Array<{ url: string; index: boolean }>;
    const started = Date.now();
    if (job.payload.query) {
      entries = (await this.search.search(job.payload.query)).map((url) => ({ url, index: false }));
    } else {
      const page = await this.website.discoveryPage(job.payload.url!, sourceAllowed, true);
      if (!('xml' in page) || typeof page.xml !== 'string') throw new FetchPolicyError('UNSUPPORTED_CONTENT');
      entries = [...indexLinks(page.xml, page.url), ...page.sitemaps.map((url) => ({ url, index: true }))];
    }
    const found = entries.length;
    await this.updatePayload(job, { metrics: { searchMs: Date.now() - started }, found });
    await this.db.tx(async (c) => {
      await this.db.query(advisory, [], c);
      const current = await this.run(run.id, c);
      if (!['active','paused'].includes(current.state)) return;
      const budget = await this.db.one<{ articles: number; indexes: number }>(`SELECT
        count(*) FILTER (WHERE kind='discovery-article')::int AS articles,count(*) FILTER (WHERE kind='discovery-index')::int AS indexes
        FROM studio_collection_queue WHERE intake_run_id=$1`, [run.id], c);
      for (const entry of entries) {
        const matched = sourceFor(entry.url, settings.sources);
        if (!matched || matched.url === job.payload.url) continue;
        if (entry.index) {
          const depth = (job.payload.depth ?? 0) + 1;
          if (depth > 2 || budget!.indexes >= 65) continue;
          if (await this.enqueue(c, run, 'discovery-index', matched.url, { url: matched.url, depth, host: matched.source.host })) budget!.indexes++;
        } else {
          if (budget!.articles >= (run.settings as DiscoverySettings).maxArticles) continue;
          if (await this.enqueue(c, run, 'discovery-article', matched.url, { url: matched.url, host: matched.source.host })) budget!.articles++;
        }
      }
    });
    return { state: 'completed', code: 'DISCOVERY_INDEXED' };
  }

  private async processArticle(job: Job): Promise<Outcome> {
    const current = (await this.settings()).settings;
    const permitted = (value: string) => sourceFor(value, current.sources);
    const original = permitted(job.payload.url!);
    if (!original) throw new FetchPolicyError('HOST_NOT_ALLOWED');
    const started = Date.now();
    if (!job.payload.refresh && await this.db.one(`SELECT 1 FROM studio_collection_queue q
      WHERE q.kind='discovery-article' AND q.target_key=$1 AND q.id<>$2 AND q.state='completed'
        AND q.result_code IN ('READY_FOR_REVIEW','NO_RESTAURANTS','DISCOVERY_NOT_RELEVANT')
        AND q.updated_at>now()-interval '1 day' LIMIT 1`, [job.target_key, job.id])) return { state: 'completed', code: 'DISCOVERY_DUPLICATE' };
    const checked = await this.website.discoveryPage(original.url, (url) => Boolean(permitted(url)));
    if (!('content' in checked) || !checked.content) throw new FetchPolicyError('UNSUPPORTED_CONTENT');
    const canonical = permitted(checked.canonicalUrl);
    if (!canonical || !permitted(original.url)) throw new FetchPolicyError('HOST_NOT_ALLOWED');
    if (checked.noAi) throw new FetchPolicyError('ROBOTS_NO_AI');
    const { title, publishedAt } = checked.content;
    const cleanedText = checked.content.cleanedText?.replace(/[\p{L}\p{N}_.+-]+@[a-z0-9.-]+\.[a-z]{2,}/giu, ' ')
      .replace(/(?:\+84|\b0)[ .-]?[35789](?:[ .-]?\d){8}\b/g, ' ');
    await this.updatePayload(job, { url: canonical.url, title, metrics: { fetchMs: Date.now() - started } });
    if (!cleanedText || !relevantArticle(title ?? '', cleanedText, current)) return { state: 'completed', code: 'DISCOVERY_NOT_RELEVANT' };
    const sourceContent: SourceContent = { title, cleanedText, publishedAt,
      metadata: { intakeSections: articleSections(cleanedText) } };
    const source = await this.collector.recordIntake('discovery', { platform: 'website', canonicalUrl: canonical.url }, sourceContent,
      { reference: 'allowed', storage: 'allowed', ai: 'allowed', publication: 'unknown', basis: canonical.source.basis });
    if (source.canonicalUrl !== canonical.url) return { state: 'completed', code: 'DISCOVERY_DUPLICATE', source: source.id };
    const latest = (await this.settings()).settings;
    const scope = sourceFor(canonical.url, latest.sources);
    if (!scope) throw new FetchPolicyError('HOST_NOT_ALLOWED');
    const cooldown = await this.ai.cooldown();
    const useGemini = scope.source.cloud && (current.provider === 'gemini' ||
      (current.provider === 'auto' && this.ai.geminiConfigured && !cooldown));
    if (current.provider === 'gemini' && !useGemini) throw new FetchPolicyError('DISCOVERY_CLOUD_NOT_ALLOWED');
    const local = this.ai.provider('local', 'discovery', current.model).capabilities().configured;
    let result = await this.extract(job, source.id, useGemini ? 'gemini' : 'local', 'discovery', current.model);
    if (current.provider === 'auto' && useGemini && local && canFallBack(result.errorCode)) {
      result = await this.extract(job, source.id, 'local', 'discovery', current.model);
    }
    if (result.status === 'failed' || result.status === 'permission_required' || result.status === 'processing') return this.failedExtraction(result);
    const dedupStarted = Date.now();
    if (result.candidates.length) await this.extraction.stageForReview(result.id);
    await this.updatePayload(job, { metrics: { ...job.payload.metrics, reviewMs: Date.now() - dedupStarted } });
    return { state: 'completed', code: result.candidates.length ? 'READY_FOR_REVIEW' : 'NO_RESTAURANTS', source: source.id, extraction: result.id };
  }

  private async extract(job: Job, source: string, mode: 'gemini' | 'local', kind: Kind, model?: string) {
    const started = Date.now();
    const provider = this.ai.provider(mode, kind, model);
    if (!provider.capabilities().configured) throw new ExtractionError('AI_NOT_CONFIGURED');
    const result = await this.extraction.start(source, job.actor_id, undefined, undefined, undefined, false,
      { provider, promptVersion: kind === 'tiktok' ? 'intake-tiktok-2' : 'intake-discovery-1', maxConcurrent: 6, refresh: job.payload.refresh });
    await this.updatePayload(job, { metrics: { ...job.payload.metrics,
      aiMs: (job.payload.metrics?.aiMs ?? 0) + Date.now() - started, inputTokens: result.usage?.inputTokens ?? 0,
      outputTokens: result.usage?.outputTokens ?? 0 } });
    return result;
  }

  private failedExtraction(result: FoodExtractionResult): Outcome {
    return { state: 'failed', code: result.errorCode ?? 'AI_BUSY', source: result.sourceId, extraction: result.id,
      retry: result.status === 'processing' || Boolean(result.retryable || result.manualRetryable) };
  }
}

