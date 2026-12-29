import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { relevanceDimensions, type RelevanceDimension } from '@locavia/shared';
import { createHmac, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import type {
  CollectionJob, CollectionPreview, CollectionPreviewRow, CollectorProvider, LocalRelevanceAssessment, RawCollection,
  SourceContent, SourcePlatform, SourceReference, SourceRights,
} from '@locavia/shared';
import type { ConfirmDto, EvidenceDto, KeywordDto, ManualSourceDto, PreviewDto, RightsDto } from './collector.dto';
import {
  assessRelevance, cleanText, contentHash, extractionInput, identifyUrl, identity, MAX_ATTEMPTS, MAX_BATCH,
  localWeights, searchKey, storageAllowed,
} from './collector-policy';
import { CollectorStore, type JobDocument, type JobRow } from './collector.store';
import { FetchPolicyError, WebsiteProvider } from './website-provider';

const manualProviders: CollectorProvider[] = [
  { id: 'facebook', inputs: ['url', 'text'], status: 'manual_only', capabilities: ['manual', 'discovery_link'], authorization: 'platform_approval_and_rights' },
  { id: 'tiktok', inputs: ['url', 'text'], status: 'manual_only', capabilities: ['manual', 'discovery_link'], authorization: 'platform_approval_and_rights' },
  { id: 'manual', inputs: ['text'], status: 'available', capabilities: ['manual'], authorization: 'source_rights' },
];

const permissionErrors = new Set(['ROBOTS_DENIED', 'ROBOTS_UNAVAILABLE', 'HOST_NOT_ALLOWED', 'ACCESS_DENIED', 'UNSAFE_ADDRESS', 'STORAGE_PERMISSION_REQUIRED']);
const cancellable = new Set(['queued', 'requires_manual_input', 'permission_required', 'failed']);
const now = () => new Date().toISOString();
const text = (value?: string) => typeof value === 'string' ? cleanText(value) || undefined : undefined;
const list = (values?: string[]) => {
  const items = [...new Set((values ?? []).map(text).filter((item): item is string => !!item))];
  return items.length ? items : undefined;
};

function rightsFrom(dto: RightsDto): SourceRights {
  const basis = text(dto.basis);
  if ([dto.reference, dto.storage, dto.ai, dto.publication].includes('allowed') && !basis) {
    throw new BadRequestException('RIGHTS_BASIS_REQUIRED');
  }
  if (dto.retentionUntil && !Number.isFinite(Date.parse(dto.retentionUntil))) throw new BadRequestException('INVALID_RETENTION');
  return {
    reference: dto.reference, storage: dto.storage, ai: dto.ai, publication: dto.publication, basis,
    retentionUntil: dto.retentionUntil ? new Date(dto.retentionUntil).toISOString() : undefined,
  };
}

function jobView(row: JobRow): CollectionJob {
  const { rights: _rights, keywordIds: _keywords, retryable, ...doc } = row.document;
  return {
    ...doc, id: row.id, sourceId: row.source_id ?? undefined,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
    canRun: doc.status === 'queued',
    canRetry: doc.status === 'failed' && !!retryable && doc.attempts < MAX_ATTEMPTS,
    canCancel: cancellable.has(doc.status),
  };
}

function sourceView(row: NonNullable<Awaited<ReturnType<CollectorStore['source']>>>): RawCollection {
  const result = { ...row.document, id: row.id, keywordIds: row.keyword_ids, aiReady: false };
  result.aiReady = !!extractionInput(result);
  return result;
}

@Injectable()
export class CollectorService {
  private readonly previewKey = randomBytes(32);

  private readonly relevanceWeights: Record<RelevanceDimension, number>;

  constructor(private readonly store: CollectorStore, private readonly website: WebsiteProvider, config: ConfigService) {
    this.relevanceWeights = localWeights;
    const configured = config.get<string>('COLLECTOR_RELEVANCE_WEIGHTS');
    if (configured) {
      try {
        const weights = JSON.parse(configured) as Record<RelevanceDimension, number>;
        if (relevanceDimensions.every((key) => Number.isInteger(weights[key]) && weights[key] >= 0) &&
            relevanceDimensions.reduce((total, key) => total + weights[key], 0) === 100) {
          this.relevanceWeights = weights;
        } else throw new Error('invalid weights');
      } catch {
        new Logger(CollectorService.name).warn('Invalid COLLECTOR_RELEVANCE_WEIGHTS, using defaults');
      }
    }
  }

  providers() {
    return [...manualProviders, this.website.describe('website'), this.website.describe('rss')];
  }

  private token(data: PreviewDto, rights: SourceRights) {
    return createHmac('sha256', this.previewKey)
      .update(JSON.stringify([data.urls, !!data.rss, !!data.automatic, rights, data.keywordIds ?? []])).digest('hex');
  }

  private disposition(reference: SourceReference, data: PreviewDto, rights: SourceRights): CollectionPreviewRow['disposition'] {
    if (rights.reference !== 'allowed') return 'permission_required';
    if (!data.automatic || reference.platform === 'facebook' || reference.platform === 'tiktok') return 'manual';
    if (!storageAllowed(rights) || !this.website.canFetch(reference.canonicalUrl!)) return 'permission_required';
    return 'automatic';
  }

  private parseBatch(data: PreviewDto, rights: SourceRights) {
    const lines = data.urls.split(/\r\n?|\n/).map((input, i) => ({ input: input.trim(), line: i + 1 }))
      .filter((row) => row.input);
    if (!lines.length || lines.length > MAX_BATCH) throw new BadRequestException('INVALID_BATCH_SIZE');
    const seen = new Set<string>();
    return lines.map(({ input, line }): CollectionPreviewRow => {
      const reference = identifyUrl(input, data.rss);
      if (!reference) return { input, line, disposition: 'invalid' };
      const key = identity(reference);
      const disposition = seen.has(key) ? 'duplicate' : this.disposition(reference, data, rights);
      seen.add(key);
      return { input, line, ...reference, disposition };
    });
  }

  async preview(data: PreviewDto): Promise<CollectionPreview> {
    const rights = rightsFrom(data.rights);
    const rows = this.parseBatch(data, rights);
    await this.store.read(async (client) => {
      for (const row of rows) {
        if (!row.platform || row.disposition === 'duplicate') continue;
        const ref = row as CollectionPreviewRow & SourceReference;
        if (await this.store.byIdentity(client, identity(ref)) || await this.store.matchingSource(client, ref)) {
          row.disposition = 'duplicate';
        }
      }
    });
    const count = (kind: CollectionPreviewRow['disposition']) => rows.filter((row) => row.disposition === kind).length;
    const invalid = count('invalid');
    return { rows, total: rows.length, invalid, valid: rows.length - invalid, duplicate: count('duplicate'),
      manual: count('manual'), automatic: count('automatic'), token: this.token(data, rights) };
  }

  async confirm(data: ConfirmDto) {
    const rights = rightsFrom(data.rights);
    if (data.token !== this.token(data, rights)) throw new BadRequestException('PREVIEW_CHANGED');
    if (rights.reference !== 'allowed') throw new ForbiddenException('REFERENCE_PERMISSION_REQUIRED');
    const rows = this.parseBatch(data, rights);
    return this.store.write(async (client) => {
      const results: CollectionJob[] = [];
      for (const row of rows) {
        if (!row.platform || row.disposition === 'duplicate') continue;
        const reference = identifyUrl(row.input, data.rss)!;
        const key = identity(reference);
        const existing = await this.store.byIdentity(client, key);
        if (existing) {
          if (existing.source_id) await this.store.attachKeywords(client, existing.source_id, data.keywordIds ?? []);
          // Permit a fresh authorized confirmation for a reference that could not previously be fetched.
          if (row.disposition === 'automatic' && !existing.source_id &&
              ['requires_manual_input', 'permission_required', 'cancelled'].includes(existing.document.status) &&
              existing.document.attempts < MAX_ATTEMPTS) {
            results.push(jobView(await this.store.updateJob(client, existing, {
              ...existing.document, status: 'queued', accessStatus: 'authorized', rights, errorCode: undefined,
              keywordIds: [...new Set([...existing.document.keywordIds, ...(data.keywordIds ?? [])])],
            })));
          } else results.push(jobView(existing));
          continue;
        }
        const linked = await this.store.matchingSource(client, reference);
        if (linked) await this.store.attachKeywords(client, linked, data.keywordIds ?? []);
        const linkedSource = linked ? await this.store.source(client, linked) : undefined;
        const status = linkedSource?.document.collectionStatus ??
          (row.disposition === 'automatic' ? 'queued' : row.disposition === 'permission_required'
            ? 'permission_required' : 'requires_manual_input');
        const accessStatus = row.disposition === 'automatic' ? 'authorized' :
          row.disposition === 'permission_required' ? 'permission_required' : 'manual';
        const job = await this.store.insertJob(client, key, {
          ...reference, originalUrl: row.input, status, accessStatus, attempts: 0, rights,
          keywordIds: data.keywordIds ?? [],
        }, linked);
        results.push(jobView(job));
      }
      return results;
    });
  }

  async manual(data: ManualSourceDto) {
    await this.maintenance();
    const rights = rightsFrom(data.rights);
    if (!storageAllowed(rights)) throw new ForbiddenException('STORAGE_PERMISSION_REQUIRED');
    const originalUrl = data.url?.trim() || undefined;
    const reference = originalUrl ? identifyUrl(originalUrl, data.rss || data.platform === 'rss') : { platform: data.platform ?? 'manual' };
    if (!reference) throw new BadRequestException('INVALID_URL');
    if (data.platform && data.platform !== 'manual' && reference.platform !== data.platform) {
      throw new BadRequestException('AI_SOURCE_PLATFORM_MISMATCH');
    }
    if (originalUrl && rights.reference !== 'allowed') throw new ForbiddenException('REFERENCE_PERMISSION_REQUIRED');
    if (data.publishedAt && !Number.isFinite(Date.parse(data.publishedAt))) throw new BadRequestException('INVALID_DATE');
    const cleanedText = text(data.rawText);
    const rawText = cleanedText ? data.rawText : undefined;
    const transcript = text(data.transcript);
    const hashtags = list([...(data.hashtags ?? []), ...((rawText ?? '').match(/#[\p{L}\p{N}_]{2,79}/gu) ?? []).slice(0, 30)])?.slice(0, 30);
    const content = {
      title: text(data.title), rawText, cleanedText, transcript, notes: text(data.notes),
      pageReference: text(data.pageReference), placeNames: list(data.placeNames), dishes: list(data.dishes),
      priceNotes: text(data.priceNotes), hashtags, publishedAt: data.publishedAt ? new Date(data.publishedAt).toISOString() : undefined,
    };
    const hash = contentHash(content);
    if (!hash) throw new BadRequestException('CONTENT_REQUIRED');
    const key = identity(reference, hash);
    return this.store.write(async (client) => {
      const existing = await this.store.byIdentity(client, key);
      if (existing?.document.status === 'collecting') throw new ConflictException('JOB_IN_PROGRESS');
      if (existing?.source_id) {
        await this.store.attachKeywords(client, existing.source_id, data.keywordIds ?? []);
        return sourceView((await this.store.source(client, existing.source_id))!);
      }
      const job: JobDocument = {
        ...reference, originalUrl, accessStatus: 'manual', status: 'collected', attempts: existing?.document.attempts ?? 0,
        rights, keywordIds: [...new Set([...(existing?.document.keywordIds ?? []), ...(data.keywordIds ?? [])])],
      };
      const stored = await this.saveResult(client, job, reference, content, 'manual', false, data.evidence ?? {});
      if (existing) await this.store.updateJob(client, existing, stored.job, stored.source.id);
      else await this.store.insertJob(client, key, stored.job, stored.source.id);
      return stored.source;
    });
  }

  async recordIntake(kind: 'tiktok' | 'discovery', reference: SourceReference, content: SourceContent, data: RightsDto) {
    const rights = rightsFrom(data);
    const hash = contentHash(content);
    if (!hash || !reference.canonicalUrl) throw new BadRequestException('CONTENT_REQUIRED');
    await this.maintenance();
    return this.store.write(async (client) => {
      const existing = await this.store.matchingSource(client, reference, hash);
      if (existing) {
        const row = await this.store.source(client, existing);
        const previous = row!.document;
        // A crawler refresh must never broaden previously recorded permissions or replace a manual capture.
        if (previous.metadata?.intake === kind && previous.canonicalUrl === reference.canonicalUrl &&
            extractionInput(sourceView(row!)) && (contentHash(previous) !== hash || previous.title !== content.title)) {
          if (!reference.externalContentId) {
            const sameContent = await this.store.matchingSource(client, { platform: reference.platform }, hash);
            if (sameContent && sameContent !== existing) return sourceView((await this.store.source(client, sameContent))!);
          }
          const collectedAt = now();
          const next = { ...previous, ...content, collectedAt, metadata: { ...content.metadata, intake: kind } };
          await this.store.updateSource(client, existing, next, false);
          await client.query('UPDATE collector_sources SET content_hash=$2,collected_at=$3 WHERE id=$1', [existing, hash, collectedAt]);
        }
        return sourceView((await this.store.source(client, existing))!);
      }
      const job: JobDocument = { ...reference, originalUrl: reference.canonicalUrl, accessStatus: 'authorized',
        status: 'collected', attempts: 1, rights, keywordIds: [] };
      const stored = await this.saveResult(client, job, reference, {
        ...content, metadata: { ...content.metadata, intake: kind },
      }, kind === 'tiktok' ? 'manual' : 'website');
      return stored.source;
    });
  }

  private async saveResult(
    client: PoolClient, job: JobDocument, reference: SourceReference, content: SourceContent,
    method: RawCollection['collectionMethod'], noAi = false, evidence = {},
  ) {
    if (!storageAllowed(job.rights)) throw new FetchPolicyError('STORAGE_PERMISSION_REQUIRED');
    await this.store.purgeExpired(client);
    const collectedAt = now();
    const hash = contentHash(content);
    const rights = noAi ? { ...job.rights, ai: 'restricted' as const } : job.rights;
    const duplicate = await this.store.matchingSource(client, reference, hash);
    if (duplicate && noAi) {
      const previous = (await this.store.source(client, duplicate))!.document;
      await this.store.updateSource(client, duplicate, {
        ...previous, rights: { ...previous.rights, ai: 'restricted' }, rightsUpdatedAt: collectedAt,
        providerAiRestricted: true,
      }, false);
    }
    const sourceId = duplicate ?? await this.store.insertSource(client, {
      ...reference, ...content, originalUrl: job.originalUrl, collectionMethod: method,
      collectionStatus: hash ? 'collected' : 'partial', collectedAt, rights, rightsUpdatedAt: collectedAt,
      providerAiRestricted: noAi, localRelevance: assessRelevance(evidence, collectedAt, this.relevanceWeights),
    }, hash);
    await this.store.attachKeywords(client, sourceId, job.keywordIds);
    const source = sourceView((await this.store.source(client, sourceId))!);
    return {
      source,
      job: { ...job, status: source.collectionStatus, title: source.title, errorCode: undefined, retryable: false },
    };
  }

  async jobs(offset: number) {
    await this.maintenance();
    const page = await this.store.read((client) => this.store.jobs(client, offset));
    return { items: page.items.map(jobView), nextOffset: page.nextOffset };
  }

  private async maintenance() {
    await this.store.write(async (client) => {
      await this.store.purgeExpired(client);
      await client.query(`UPDATE collector_jobs
        SET document=document || '{"status":"failed","errorCode":"JOB_INTERRUPTED","retryable":true}'::jsonb, updated_at=now()
        WHERE document->>'status'='collecting' AND updated_at < now() - interval '60 seconds'`);
    });
  }

  async run(id: string) {
    await this.maintenance();
    const claim = await this.store.write(async (client) => {
      const row = await this.store.job(client, id);
      if (!row) throw new NotFoundException('JOB_NOT_FOUND');
      const view = jobView(row);
      if (!view.canRun && !view.canRetry) return { row, execute: false };
      if (view.canRetry && Date.now() - row.updated_at.getTime() < 2500 * row.document.attempts) {
        throw new ConflictException('RETRY_LATER');
      }
      const { rows: [active] } = await client.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM collector_jobs WHERE document->>'status'='collecting'",
      );
      if (active.count >= 2) throw new ConflictException('COLLECTOR_BUSY');
      const doc = { ...row.document, status: 'collecting' as const, attempts: row.document.attempts + 1, errorCode: undefined };
      return { row: await this.store.updateJob(client, row, doc), execute: true };
    });
    const { row } = claim;
    if (!claim.execute) return jobView(row);
    const doc = row.document;
    try {
      if (!storageAllowed(doc.rights)) throw new FetchPolicyError('STORAGE_PERMISSION_REQUIRED');
      const result = await this.website.collect(doc.canonicalUrl!, doc.platform);
      const reference = { ...identifyUrl(result.canonicalUrl, result.method === 'rss')!, platform: result.method };
      return await this.store.write(async (client) => {
        const current = (await this.store.job(client, id))!;
        if (current.document.status !== 'collecting' || current.document.attempts !== doc.attempts) return jobView(current);
        const stored = await this.saveResult(client, doc, reference, result.content, result.method, result.noAi);
        return jobView(await this.store.updateJob(client, current, stored.job, stored.source.id));
      });
    } catch (error) {
      const failure = error instanceof FetchPolicyError ? error : new FetchPolicyError('COLLECTION_FAILED', true);
      return this.store.write(async (client) => {
        const current = (await this.store.job(client, id))!;
        if (current.document.status !== 'collecting' || current.document.attempts !== doc.attempts) return jobView(current);
        const status = permissionErrors.has(failure.code) ? 'permission_required' :
          failure.code === 'UNSUPPORTED_CONTENT' ? 'unsupported' : 'failed';
        return jobView(await this.store.updateJob(client, current, {
          ...doc, status, accessStatus: status === 'permission_required' ? 'permission_required' :
            status === 'unsupported' ? 'unsupported' : 'authorized', errorCode: failure.code, retryable: failure.retryable,
        }));
      });
    }
  }

  cancel(id: string) {
    return this.store.write(async (client) => {
      const row = await this.store.job(client, id);
      if (!row) throw new NotFoundException('JOB_NOT_FOUND');
      if (row.document.status === 'cancelled') return jobView(row);
      if (!cancellable.has(row.document.status)) throw new ConflictException('JOB_CANNOT_CANCEL');
      return jobView(await this.store.updateJob(client, row, { ...row.document, status: 'cancelled', retryable: false }));
    });
  }

  async sources(offset: number, filters: Parameters<CollectorStore['sources']>[2]) {
    await this.maintenance();
    const page = await this.store.read((client) => this.store.sources(client, offset, filters));
    return { items: page.items.map(sourceView), nextOffset: page.nextOffset };
  }

  async refreshAuthorized(id: string, originalUrl: string, method: 'website' | 'rss') {
    await this.maintenance();
    const current = await this.store.read(async (c) => this.store.source(c, id));
    const input = current?.document;
    if (!input || input.collectionMethod !== method || !input.canonicalUrl ||
        input.rights.reference !== 'allowed' || !storageAllowed(input.rights)) {
      throw new ForbiddenException('REFRESH_PERMISSION_REQUIRED');
    }
    // The scheduled source is already authorized below at fetch time by the existing provider policy.
    // Use only the recorded canonical endpoint or original Collector URL.
    if (input.canonicalUrl !== identifyUrl(originalUrl,method==='rss')?.canonicalUrl && input.originalUrl !== originalUrl) {
      throw new ForbiddenException('REFRESH_URL_MISMATCH');
    }
    const checked = await this.website.collect(originalUrl, method);
    const hash = contentHash(checked.content);
    const previous = contentHash(input);
    if (!hash || !previous) throw new BadRequestException('REFRESH_CONTENT_UNAVAILABLE');
    return this.store.write(async (c) => {
      const latest = (await this.store.source(c, id))?.document;
      if (!latest || latest.rights.reference !== 'allowed' || !storageAllowed(latest.rights)) {
        throw new ForbiddenException('REFRESH_PERMISSION_REQUIRED');
      }
      if (checked.noAi && !latest.providerAiRestricted) {
        await this.store.updateSource(c, id, {
          ...latest, rights: { ...latest.rights, ai: 'restricted' }, rightsUpdatedAt: now(), providerAiRestricted: true,
        }, false);
      }
      return { changed: hash !== contentHash(latest), hash };
    });
  }

  async source(id: string) {
    await this.maintenance();
    return this.store.read(async (client) => {
      const row = await this.store.source(client, id);
      if (!row) throw new NotFoundException('SOURCE_NOT_FOUND');
      return sourceView(row);
    });
  }

  async withAiSource<T>(id: string, operation: (input: NonNullable<ReturnType<typeof extractionInput>>, client: PoolClient) => Promise<T>) {
    await this.maintenance();
    return this.store.write(async (client) => {
      const row = await this.store.source(client, id);
      if (!row) throw new NotFoundException('SOURCE_NOT_FOUND');
      const input = extractionInput(sourceView(row));
      if (!input) throw new ForbiddenException('AI_NOT_ALLOWED');
      return operation(input, client);
    });
  }

  purgeExpiredSources() { return this.maintenance(); }

  lockSourceWrites(client: PoolClient) { return this.store.lockWrite(client); }

  getRelevanceWeights() { return { ...this.relevanceWeights }; }

  assessExtractionRelevance(evidence: LocalRelevanceAssessment['evidence']) {
    return assessRelevance(evidence, now(), this.relevanceWeights);
  }

  async handoff(id: string) {
    const input = extractionInput(await this.source(id));
    if (!input) throw new ForbiddenException('AI_NOT_ALLOWED');
    return input;
  }

  async updateRights(id: string, dto: RightsDto) {
    await this.maintenance();
    const rights = rightsFrom(dto);
    return this.store.write(async (client) => {
      const row = await this.store.source(client, id);
      if (!row) throw new NotFoundException('SOURCE_NOT_FOUND');
      let previous = row.document;
      if (previous.canonicalUrl && rights.reference !== 'allowed') {
        previous = { ...previous, originalUrl: undefined, canonicalUrl: undefined, externalContentId: undefined };
        await client.query(
          "UPDATE collector_jobs SET identity='redacted:' || id, document=document - ARRAY['originalUrl','canonicalUrl','externalContentId'] WHERE source_id=$1",
          [id],
        );
      }
      if (previous.providerAiRestricted && rights.ai === 'allowed') throw new ForbiddenException('AI_NOT_ALLOWED');
      const rightsUpdatedAt = now();
      if (!storageAllowed(rights)) {
        const { platform, canonicalUrl, externalContentId, originalUrl, collectionMethod, collectedAt, providerAiRestricted } = previous;
        await this.store.updateSource(client, id, {
          platform, canonicalUrl, externalContentId, originalUrl, collectionMethod, collectedAt,
          providerAiRestricted, collectionStatus: 'partial', rights, rightsUpdatedAt,
          localRelevance: assessRelevance({}, rightsUpdatedAt),
        }, true);
        await client.query("UPDATE collector_jobs SET document=document - 'title' WHERE source_id=$1", [id]);
      } else await this.store.updateSource(client, id, { ...previous, rights, rightsUpdatedAt }, false);
      return sourceView((await this.store.source(client, id))!);
    });
  }

  updateRelevance(id: string, evidence: EvidenceDto) {
    return this.store.write(async (client) => {
      await this.store.purgeExpired(client);
      const row = await this.store.source(client, id);
      if (!row) throw new NotFoundException('SOURCE_NOT_FOUND');
      if (!storageAllowed(row.document.rights)) throw new ForbiddenException('STORAGE_PERMISSION_REQUIRED');
      const document = { ...row.document, localRelevance: assessRelevance(evidence, now(), this.relevanceWeights) };
      await this.store.updateSource(client, id, document, false);
      return sourceView({ ...row, document });
    });
  }

  keywords() {
    return this.store.read((client) => this.store.keywords(client));
  }

  saveKeyword(data: KeywordDto, id?: string) {
    const label = text(data.text);
    if (!label || searchKey(label).length < 2) throw new BadRequestException('INVALID_KEYWORD');
    return this.store.write(async (client) => {
      const result = await this.store.saveKeyword(client, { ...data, text: label, area: text(data.area), category: text(data.category) }, id);
      if (!result) throw new ConflictException('KEYWORD_CONFLICT');
      return result;
    });
  }
}
