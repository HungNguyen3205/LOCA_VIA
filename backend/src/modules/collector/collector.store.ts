import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type {
  CollectionJob, CollectorPage, DiscoveryKeyword, RawCollection, SourceReference, SourceRights,
} from '@locavia/shared';
import { Db } from '../../database/db.service';
import type { KeywordDto } from './collector.dto';
import { searchKey } from './collector-policy';

export type JobDocument = Omit<CollectionJob,
  'id' | 'sourceId' | 'createdAt' | 'updatedAt' | 'canRetry' | 'canCancel' | 'canRun'> & {
  rights: SourceRights;
  keywordIds: string[];
  retryable?: boolean;
};

export interface JobRow {
  id: string;
  identity: string;
  source_id: string | null;
  document: JobDocument;
  created_at: Date;
  updated_at: Date;
}

type SourceDocument = Omit<RawCollection, 'id' | 'keywordIds' | 'aiReady'>;
interface SourceRow { id: string; document: SourceDocument; keyword_ids: string[] }

@Injectable()
export class CollectorStore {
  constructor(private readonly db: Db) {}

  async read<T>(work: (client: PoolClient) => Promise<T>) {
    let client: PoolClient | undefined;
    try {
      client = await this.db.connect();
      return await work(client);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('COLLECTOR_STORAGE_UNAVAILABLE');
    } finally {
      client?.release();
    }
  }

  write<T>(work: (client: PoolClient) => Promise<T>) {
    return this.read(async (client) => {
      await client.query('BEGIN');
      try {
        // Serialize the short Collector writes so conflicting URL and text identities resolve together.
        await this.lockWrite(client);
        const result = await work(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    });
  }

  async lockWrite(client: PoolClient) {
    await client.query('SELECT pg_advisory_xact_lock(71685803)');
  }

  async job(client: PoolClient, id: string) {
    return (await client.query<JobRow>('SELECT * FROM collector_jobs WHERE id = $1', [id])).rows[0];
  }

  async byIdentity(client: PoolClient, identity: string) {
    return (await client.query<JobRow>('SELECT * FROM collector_jobs WHERE identity = $1', [identity])).rows[0];
  }

  async insertJob(client: PoolClient, identity: string, doc: JobDocument, sourceId?: string) {
    return (await client.query<JobRow>(
      'INSERT INTO collector_jobs(identity, document, source_id) VALUES ($1,$2,$3) RETURNING *',
      [identity, doc, sourceId],
    )).rows[0];
  }

  async updateJob(client: PoolClient, row: JobRow, doc: JobDocument, sourceId = row.source_id) {
    return (await client.query<JobRow>(
      'UPDATE collector_jobs SET document = $2, source_id = $3, updated_at = now() WHERE id = $1 RETURNING *',
      [row.id, doc, sourceId],
    )).rows[0];
  }

  async jobs(client: PoolClient, offset: number): Promise<CollectorPage<JobRow>> {
    const { rows } = await client.query<JobRow>(
      'SELECT * FROM collector_jobs ORDER BY created_at DESC, id DESC LIMIT 31 OFFSET $1', [offset],
    );
    return { items: rows.slice(0, 30), nextOffset: rows.length > 30 ? offset + 30 : null };
  }

  async matchingSource(client: PoolClient, source: SourceReference, hash?: string) {
    const { rows } = await client.query<{ id: string }>(
      'SELECT id FROM collector_sources WHERE canonical_url = $1 OR (platform = $2 AND (external_id = $3 OR ($3::text IS NULL AND external_id IS NULL AND content_hash = $4))) ORDER BY CASE WHEN canonical_url = $1 THEN 0 WHEN external_id = $3 THEN 1 ELSE 2 END, collected_at, id LIMIT 1',
      [source.canonicalUrl, source.platform, source.externalContentId, hash],
    );
    return rows[0]?.id;
  }

  async source(client: PoolClient, id: string) {
    return (await client.query<SourceRow>(
      'SELECT s.id, s.document, ARRAY(SELECT keyword_id FROM collector_source_keywords WHERE source_id = s.id ORDER BY keyword_id) AS keyword_ids FROM collector_sources s WHERE id = $1',
      [id],
    )).rows[0];
  }

  async sources(
    client: PoolClient, offset: number, filters: {
      q?: string; platform?: string; status?: string; relevance?: string;
      rights?: string; permission?: string; aiReady?: boolean; keyword?: string;
    },
  ): Promise<CollectorPage<SourceRow>> {
    const { rows } = await client.query<SourceRow>(
      `SELECT s.id, s.document,
        ARRAY(SELECT keyword_id FROM collector_source_keywords WHERE source_id = s.id ORDER BY keyword_id) AS keyword_ids
      FROM collector_sources s
      WHERE ($1 = '' OR strpos(search_key, $1) > 0)
        AND ($2::text IS NULL OR platform = $2)
        AND ($3::text IS NULL OR document->>'collectionStatus' = $3)
        AND ($4::text IS NULL OR document->'localRelevance'->>'classification' = $4)
        AND ($5::text IS NULL OR document->'rights'->>($6::text) = $5)
        AND ($7::boolean IS NULL OR (
          COALESCE(document->'rights'->>'storage' = 'allowed' AND document->'rights'->>'ai' = 'allowed'
          AND (document->'rights'->>'retentionUntil' IS NULL OR (document->'rights'->>'retentionUntil')::timestamptz > now())
          AND (document->>'cleanedText' IS NOT NULL OR document->>'transcript' IS NOT NULL
            OR document->>'notes' IS NOT NULL OR document->>'priceNotes' IS NOT NULL
            OR document->'placeNames' IS NOT NULL OR document->'dishes' IS NOT NULL), false) = $7))
        AND ($8::uuid IS NULL OR EXISTS (SELECT 1 FROM collector_source_keywords k WHERE k.source_id = s.id AND k.keyword_id = $8))
      ORDER BY collected_at DESC, id DESC LIMIT 31 OFFSET $9`,
      [searchKey(filters.q ?? ''), filters.platform, filters.status, filters.relevance, filters.rights,
        filters.permission ?? 'storage', filters.aiReady, filters.keyword, offset],
    );
    return { items: rows.slice(0, 30), nextOffset: rows.length > 30 ? offset + 30 : null };
  }

  async insertSource(client: PoolClient, document: SourceDocument, hash?: string) {
    const { rows: [row] } = await client.query<{ id: string }>(
      'INSERT INTO collector_sources(platform, canonical_url, external_id, content_hash, document, search_key, collected_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [document.platform, document.canonicalUrl, document.externalContentId, hash, document,
        this.search(document), document.collectedAt],
    );
    return row.id;
  }

  async updateSource(client: PoolClient, id: string, document: SourceDocument, clearHash: boolean) {
    await client.query(
      'UPDATE collector_sources SET document=$2, search_key=$3, content_hash=CASE WHEN $4 THEN NULL ELSE content_hash END, canonical_url=$5, external_id=$6 WHERE id=$1',
      [id, document, this.search(document), clearHash, document.canonicalUrl, document.externalContentId],
    );
  }

  private search(document: SourceDocument) {
    return searchKey([
      document.title, document.canonicalUrl, document.cleanedText, document.transcript, document.notes,
      document.pageReference, document.priceNotes, document.placeNames?.join(' '), document.dishes?.join(' '),
      document.hashtags?.join(' '),
    ].filter(Boolean).join(' '));
  }

  async attachKeywords(client: PoolClient, sourceId: string, ids: string[]) {
    if (ids.length) await client.query(
      'INSERT INTO collector_source_keywords(source_id, keyword_id) SELECT $1, id FROM collector_keywords WHERE id = ANY($2::uuid[]) ON CONFLICT DO NOTHING',
      [sourceId, ids],
    );
  }

  async keywords(client: PoolClient) {
    return (await client.query<DiscoveryKeyword>(
      `SELECT k.id, k.text, k.keyword_group AS "group", k.area, k.category, k.active,
        count(s.id)::int AS "sourceCount", max(s.collected_at) AS "lastCollectedAt"
      FROM collector_keywords k LEFT JOIN collector_source_keywords l ON l.keyword_id = k.id
      LEFT JOIN collector_sources s ON l.source_id = s.id GROUP BY k.id
      ORDER BY k.active DESC, k.keyword_group, k.text`,
    )).rows;
  }

  async saveKeyword(client: PoolClient, data: KeywordDto, id?: string) {
    if (id) {
      const result = await client.query<{ id: string }>(
        `UPDATE collector_keywords SET text=$2, search_key=$3, keyword_group=$4, area=$5, category=$6, active=coalesce($7,active)
        WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM collector_keywords WHERE id<>$1 AND keyword_group=$4 AND search_key=$3) RETURNING id`,
        [id, data.text, searchKey(data.text), data.group, data.area, data.category, data.active],
      );
      return result.rows[0];
    }
    const result = await client.query<{ id: string }>(
      `INSERT INTO collector_keywords(text,search_key,keyword_group,area,category,active)
      VALUES ($1,$2,$3,$4,$5,coalesce($6,true)) ON CONFLICT (keyword_group,search_key) DO NOTHING RETURNING id`,
      [data.text, searchKey(data.text), data.group, data.area, data.category, data.active],
    );
    return result.rows[0];
  }

  async purgeExpired(client: PoolClient) {
    // Keep the audit/reference shell and clear stored text when the retention window closes.
    await client.query(`
      UPDATE collector_jobs j SET document=j.document - 'title'
      WHERE j.document ? 'title' AND EXISTS (
        SELECT 1 FROM collector_sources s WHERE s.id=j.source_id
          AND (s.document->'rights'->>'retentionUntil')::timestamptz <= now()
      )`);
    await client.query(`
      UPDATE collector_sources
      SET content_hash=NULL, search_key=coalesce(canonical_url,''),
        document=(document - ARRAY['title','rawText','cleanedText','transcript','notes','pageReference','placeNames','dishes','priceNotes','hashtags','publishedAt','metadata'])
          || jsonb_build_object('collectionStatus','partial','localRelevance',
            jsonb_build_object('score',NULL,'classification','unknown','reasons','[]'::jsonb,'evidence','{}'::jsonb,
              'missingEvidence','["regionalCuisine","localOwnership","communityRelevance","foodTradition","affordability","longstanding"]'::jsonb,
              'assessedAt',now()))
      WHERE (document->'rights'->>'retentionUntil')::timestamptz <= now()
        AND (content_hash IS NOT NULL OR document ?| ARRAY['title','metadata','rawText','cleanedText','transcript','notes','pageReference','placeNames','dishes','priceNotes','hashtags','publishedAt']
          OR document->'localRelevance'->'evidence' <> '{}'::jsonb)`);
  }
}
