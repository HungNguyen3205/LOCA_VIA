import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ContentStatus, foodFields, foodRequiredFields, relevanceDimensions, type FoodCaseDetail, type FoodCaseSummary, type FoodFact,
  type FieldEvidence, type FoodField, type FoodSourceComparison, type GeoPoint, type LocalRelevanceAssessment,
} from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';
import { FoodExtractionService } from '../extraction/extraction.service';
import { searchKey } from '../collector/collector-policy';
import type { FoodLinkDto, FoodPlaceMatchDto, FoodReviewDto, FoodRevisionDto, FoodVerificationDto } from './food-verification.dto';
import { findFoodMatches } from './food-matching';
import { verifiedValue } from './food-values';

// A stored AI draft can be reviewed internally before there is a source with reference rights.
const internalDraft = `s.document#>>'{rights,reference}'='unknown'
    AND s.document#>>'{rights,storage}'='allowed' AND s.document#>>'{rights,ai}'='allowed'
    AND coalesce((s.document#>>'{rights,retentionUntil}')::timestamptz > now(), true)`;

const summarySql = `SELECT p.id, p.status, p.created_at AS "createdAt", coalesce(c.revision,0) AS revision,
  c.place_id AS "placeId", c.matched_place_id AS "matchedPlaceId",
  coalesce((SELECT status='APPROVED' FROM food_places WHERE id=c.place_id),false) AS "placePublished",
  coalesce(n.value#>>'{}', safe.name) AS name, safe."suggestedName", coalesce(a.value#>>'{}',safe.address) AS address,
  (SELECT count(*)::int FROM studio_active_food_facts f WHERE f.case_id=p.id) AS "verifiedFields"
  FROM place_submissions p LEFT JOIN studio_food_cases c ON c.id=p.id
  LEFT JOIN studio_active_food_facts n ON n.case_id=p.id AND n.field='name'
  LEFT JOIN studio_active_food_facts a ON a.case_id=p.id AND a.field='address'
  LEFT JOIN LATERAL (
    SELECT coalesce(p.payload->>'name', CASE WHEN p.payload->>'type'='source_review' THEN s.document->>'title' END) AS name,
      p.payload->>'suggestedName' AS "suggestedName", nullif(p.payload#>>'{normalized,address}','') AS address
    FROM collector_sources s WHERE s.id::text=p.payload->>'sourceId'
      AND (studio_source_usable(s.document,false) OR (p.payload->>'type'='ai_extraction' AND ${internalDraft}))
  ) safe ON true`;
const caseFilter = `(c.id IS NOT NULL OR p.payload->>'type' IN ('ai_extraction','source_review'))`;

type SourceRow = Omit<FoodSourceComparison, 'claims' | 'evidence' | 'conflicts'> & {
  draft: { fields?: Record<string, string | null>; menu?: unknown[] } | null;
  stagedEvidence: FieldEvidence[] | null;
  stagedConflicts: string[] | null;
  observedDistrict: string | null;
  manualClaims: { placeNames?: string[]; dishes?: string[]; priceNotes?: string } | null;
  title: string | null;
};

@Injectable()
export class FoodVerificationService {
  constructor(private readonly db: Db, private readonly collector: CollectorService,
    private readonly extraction: FoodExtractionService) {}

  async list() {
    await this.collector.purgeExpiredSources();
    await this.extraction.reconcileReview();
    return this.db.query<FoodCaseSummary>(
      `${summarySql} WHERE ${caseFilter} AND (p.status<>'HIDDEN' OR c.id IS NOT NULL)
      ORDER BY CASE p.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END, p.created_at DESC LIMIT 150`,
    );
  }

  async create(sourceId: string, actor: string) {
    await this.collector.purgeExpiredSources();
    const id = await this.db.tx(async (client) => {
      await this.collector.lockSourceWrites(client);
      await this.requireSource(sourceId, client);
      const existing = await this.db.one<{ id: string }>(
        "SELECT id FROM place_submissions WHERE payload->>'type'='source_review' AND payload->>'sourceId'=$1 AND status<>'HIDDEN'",
        [sourceId], client,
      );
      if (existing) return existing.id;
      const inserted = await this.db.one<{ id: string }>(
        'INSERT INTO place_submissions(submitted_by,payload) VALUES($1,$2) RETURNING id',
        [actor, { type: 'source_review', sourceId }], client,
      );
      await this.ensureCase(inserted!.id, client);
      await this.log(inserted!.id, actor, 'case_created', null, client);
      return inserted!.id;
    });
    return this.detail(id);
  }

  async detail(id: string): Promise<FoodCaseDetail> {
    await this.collector.purgeExpiredSources();
    await this.db.tx(async (client) => {
      await this.collector.lockSourceWrites(client);
      await this.ensureCase(id, client);
    });
    return this.db.tx(async (client) => {
      await this.db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY',[],client);
      return this.readDetail(id, client);
    });
  }

  async readDetail(id: string, client: PoolClient): Promise<FoodCaseDetail> {
    const headline = await this.db.one<FoodCaseSummary>(`${summarySql} WHERE p.id=$1 AND c.id IS NOT NULL`, [id], client);
    if (!headline) throw new NotFoundException('FOOD_CASE_NOT_FOUND');
    const [rawSources, facts, timeline] = await Promise.all([
      this.db.query<SourceRow>(
        `SELECT l.source_id AS id, l.observed_case_id AS "observedCaseId", l.relation, s.platform,
          CASE WHEN access.available THEN s.canonical_url END AS url,
          CASE WHEN access.available THEN s.document->>'title' END AS title,
          access.available, studio_source_usable(s.document,true) AS publishable,
          CASE WHEN access.available THEN s.document->>'publishedAt' END AS "publishedAt",
          s.collected_at AS "collectedAt", l.decided_at AS "linkedAt",
          CASE WHEN access.available OR access.internal_draft THEN observed.payload->'draft' END AS draft,
          CASE WHEN access.available OR access.internal_draft THEN observed.payload->'evidence' END AS "stagedEvidence",
          CASE WHEN access.available OR access.internal_draft THEN observed.payload->'conflicts' END AS "stagedConflicts",
          CASE WHEN access.available OR access.internal_draft THEN observed.payload#>>'{normalized,district}' END AS "observedDistrict",
          CASE WHEN access.available THEN jsonb_build_object('placeNames',s.document->'placeNames','dishes',s.document->'dishes',
            'priceNotes',s.document->'priceNotes') END AS "manualClaims"
        FROM studio_food_sources l JOIN collector_sources s ON s.id=l.source_id
        LEFT JOIN place_submissions observed ON observed.id=l.observed_case_id AND observed.payload->>'sourceId'=s.id::text
        CROSS JOIN LATERAL (SELECT studio_source_usable(s.document,false) AS available,
          observed.payload->>'type'='ai_extraction' AND ${internalDraft} AS internal_draft) access
        WHERE l.case_id=$1 ORDER BY coalesce(s.document->>'publishedAt',s.collected_at::text) DESC,l.source_id`,
        [id], client,
      ),
      this.db.query<FoodFact>(
        `SELECT f.field,f.decision, a.value, a.source_id AS "sourceId",
          CASE WHEN f.source_id IS NULL OR a.source_id IS NOT NULL THEN f.note ELSE '' END AS note,
          f.verified_at AS "verifiedAt", a.source_id IS NOT NULL AS available
        FROM studio_food_facts f LEFT JOIN studio_active_food_facts a USING (case_id,field)
        WHERE f.case_id=$1 ORDER BY f.verified_at DESC`, [id], client,
      ),
      this.db.query<FoodCaseDetail['timeline'][number]>(
        `SELECT action,note,details,created_at AS at FROM moderation_logs WHERE target_type='food_case' AND target_id=$1
        ORDER BY created_at DESC,id DESC LIMIT 80`, [id], client,
      ),
    ]);
    const sources = rawSources.map(({ draft, stagedEvidence, stagedConflicts, observedDistrict, manualClaims, ...source }) => {
      const fields = draft?.fields;
      const claims: FoodSourceComparison['claims'] = fields ? {
        ...fields, ...(observedDistrict ? { district: observedDistrict } : {}),
        ...(draft?.menu?.length ? { menu: JSON.stringify(draft.menu) } : {}),
      } : {
        name: manualClaims?.placeNames?.length === 1 ? manualClaims.placeNames[0] : null,
        menu: manualClaims?.dishes?.join(' · ') ?? null, price: manualClaims?.priceNotes ?? null,
      };
      return { ...source, claims, evidence: stagedEvidence ?? [], conflicts: stagedConflicts ?? [] };
    });
    const active = facts.filter((fact) => fact.available);
    const matchedSources = sources.filter((source) => source.available && source.relation === 'same_place');
    const conflicts = foodFields.filter((field) => {
      const key = field === 'district' ? 'area' : field;
      const values = matchedSources.map((source) => source.claims[field] ?? source.claims[key]).filter((value): value is string => !!value);
      return facts.some((fact) => fact.field === field && fact.decision === 'disputed') ||
        matchedSources.some((source) => source.conflicts.includes(key)) ||
        new Set(values.map(searchKey)).size > 1;
    });
    const relevance: LocalRelevanceAssessment['evidence'] = {};
    for (const dimension of relevanceDimensions) {
      const value = active.find((fact) => fact.field === dimension)?.value;
      if (typeof value === 'string') relevance[dimension] = value;
    }
    const position = active.find((fact) => fact.field === 'coordinates')?.value as GeoPoint | undefined;
    return {
      ...headline, sources, facts, timeline, conflictingFields: conflicts,
      missingFields: foodFields.filter((field) => !active.some((fact) => fact.field === field)),
      completeness: Math.round(100 * active.filter((fact) => !relevanceDimensions.some((value) => value === fact.field)).length / 9),
      localRelevance: this.collector.assessExtractionRelevance(relevance),
      matches: await findFoodMatches(this.db, client, {
        id, name: headline.name, address: headline.address, aliases: matchedSources.map((src) => src.claims.aliases).filter(Boolean).join(';'),
        point: position ?? null,
      }),
    };
  }

  async link(id: string, actor: string, data: FoodLinkDto) {
    return this.change(id, actor, data, `source:${data.relation}`, async (c) => {
      await this.requireSource(data.sourceId, c);
      if (data.observedCaseId && !await this.db.one(
        `SELECT 1 FROM place_submissions WHERE id=$1 AND payload->>'sourceId'=$2 AND status<>'HIDDEN'`,
        [data.observedCaseId, data.sourceId], c,
      )) throw new BadRequestException('FOOD_SOURCE_OBSERVATION_MISMATCH');
      const previous = await this.db.one<{ id: string | null }>(
        'SELECT observed_case_id AS id FROM studio_food_sources WHERE case_id=$1 AND source_id=$2', [id,data.sourceId], c,
      );
      const observedCaseId = data.observedCaseId ?? previous?.id ?? null;
      await this.db.query(
        `INSERT INTO studio_food_sources(case_id,source_id,observed_case_id,relation,decided_by) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(case_id,source_id) DO UPDATE SET observed_case_id=EXCLUDED.observed_case_id, relation=EXCLUDED.relation,
        decided_by=EXCLUDED.decided_by,decided_at=now()`,
        [id, data.sourceId, observedCaseId, data.relation, actor], c,
      );
      if (data.relation !== 'same_place' || (previous && observedCaseId !== previous.id)) {
        await this.db.query(
          "UPDATE studio_food_facts SET invalidated_at=now() WHERE case_id=$1 AND source_id=$2 AND invalidated_at IS NULL",
          [id, data.sourceId], c,
        );
      }
    }, false, { sourceId:data.sourceId, ...(data.observedCaseId ? { observedCaseId:data.observedCaseId } : {}) });
  }

  async verify(id: string, actor: string, data: FoodVerificationDto) {
    const value = data.decision === 'verified' ? verifiedValue(data.field, data.value) : null;
    return this.change(id, actor, data, `field:${data.field}:${data.decision}`, async (c) => {
      if (data.decision === 'verified') {
        await this.requireSource(data.sourceId!, c);
        if (!await this.db.one("SELECT 1 FROM studio_food_sources WHERE case_id=$1 AND source_id=$2 AND relation='same_place'", [id,data.sourceId], c)) {
          throw new BadRequestException('FOOD_EVIDENCE_LINK_REQUIRED');
        }
      }
      await this.db.query(
        `INSERT INTO studio_food_facts(case_id,field,decision,value,source_id,note,verified_by) VALUES($1,$2,$3,$4::jsonb,$5,$6,$7)
        ON CONFLICT(case_id,field) DO UPDATE SET decision=EXCLUDED.decision,value=EXCLUDED.value,source_id=EXCLUDED.source_id,
        note=EXCLUDED.note,verified_by=EXCLUDED.verified_by,verified_at=now(),invalidated_at=NULL`,
        [id,data.field,data.decision,value !== null ? JSON.stringify(value) : null,value !== null ? data.sourceId : null,data.note.trim(),actor], c,
      );
    }, false, { field:data.field, ...(data.sourceId ? { sourceId:data.sourceId } : {}) });
  }

  async placeMatch(id: string, actor: string, data: FoodPlaceMatchDto) {
    return this.change(id, actor, data, `place:${data.decision}`, async (c) => {
      if (!await this.db.one("SELECT 1 FROM food_places WHERE id=$1 AND NOT is_demo FOR SHARE", [data.placeId], c)) {
        throw new NotFoundException('PLACE_NOT_FOUND');
      }
      const detail = await this.readDetail(id, c);
      if (!detail.matches.some((match) => match.kind === 'place' && match.id === data.placeId)) {
        throw new BadRequestException('FOOD_PLACE_NOT_IN_COMPARISON');
      }
      if (data.decision === 'attach' && (!foodRequiredFields.every((field) => detail.facts.some((fact) => fact.field === field && fact.available)) ||
        !detail.matches.some((match) => match.kind === 'place' && match.id === data.placeId && match.comparison === 'strong'))) {
        throw new ConflictException('FOOD_MATCH_REQUIRES_IDENTITY_VERIFICATION');
      }
      await this.db.query(
        `INSERT INTO studio_food_place_matches(case_id,place_id,decision,decided_by) VALUES($1,$2,$3,$4)
        ON CONFLICT(case_id,place_id) DO UPDATE SET decision=EXCLUDED.decision,decided_by=EXCLUDED.decided_by,decided_at=now()`,
        [id,data.placeId,data.decision,actor], c,
      );
      if (data.decision === 'attach') {
        await this.db.query("UPDATE studio_food_place_matches SET decision='distinct',decided_by=$3,decided_at=now() WHERE case_id=$1 AND place_id<>$2 AND decision='attach'", [id,data.placeId,actor], c);
        await this.db.query('UPDATE studio_food_cases SET matched_place_id=$2 WHERE id=$1', [id,data.placeId], c);
      } else {
        await this.db.query('UPDATE studio_food_cases SET matched_place_id=NULL WHERE id=$1 AND matched_place_id=$2', [id,data.placeId], c);
      }
    }, false, { placeId:data.placeId });
  }

  async review(id: string, actor: string, data: FoodReviewDto) {
    return this.change(id, actor, data, `review:${data.decision}`, async (c) => {
      if (data.decision === 'approve') {
        const detail = await this.readDetail(id, c);
        if (detail.status !== ContentStatus.Pending || !foodRequiredFields.every((field) => detail.facts.some((fact) => fact.field === field && fact.available))) {
          throw new ConflictException('FOOD_REQUIRED_FIELDS_NOT_VERIFIED');
        }
      }
      const status = data.decision === 'approve' ? ContentStatus.Approved : data.decision === 'reject' ? ContentStatus.Rejected : ContentStatus.Pending;
      await this.db.query('UPDATE place_submissions SET status=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1', [id,status,actor], c);
    }, true);
  }

  async log(id: string, actor: string, action: string, note: string | null, client: PoolClient, details: object = {}) {
    await this.db.query("INSERT INTO moderation_logs(admin_id,target_type,target_id,action,note,details) VALUES($1,'food_case',$2,$3,$4,$5)", [actor,id,action,note,details], client);
  }

  async lockCase(id: string, revision: number, c: PoolClient) {
    await this.ensureCase(id, c);
    const row = await this.db.one<{ revision: number; status: ContentStatus; place_id: string | null }>(
      'SELECT c.revision,c.place_id,p.status FROM studio_food_cases c JOIN place_submissions p ON p.id=c.id WHERE c.id=$1 FOR UPDATE OF c,p',
      [id], c,
    );
    if (!row) throw new NotFoundException('FOOD_CASE_NOT_FOUND');
    if (row.revision !== revision) throw new ConflictException('FOOD_CASE_CHANGED');
    return row;
  }

  private async change(id: string, actor: string, data: FoodRevisionDto, action: string, operation: (c: PoolClient) => Promise<void>, moderation = false, details: object = {}) {
    if (data.note.trim().length < 3) throw new BadRequestException('FOOD_DECISION_NOTE_REQUIRED');
    await this.collector.purgeExpiredSources();
    await this.db.tx(async (c) => {
      await this.collector.lockSourceWrites(c);
      const row = await this.lockCase(id, data.revision, c);
      if (row.status === ContentStatus.Hidden || (row.status !== ContentStatus.Pending && !moderation) ||
        (row.place_id && !!await this.db.one("SELECT 1 FROM food_places WHERE id=$1 AND status='APPROVED'", [row.place_id], c))) {
        throw new ConflictException('FOOD_CASE_NOT_EDITABLE');
      }
      await operation(c);
      await this.db.query('UPDATE studio_food_cases SET revision=revision+1 WHERE id=$1', [id], c);
      await this.log(id, actor, action, data.note.trim(), c, details);
    });
    return this.detail(id);
  }

  private async ensureCase(id: string, c: PoolClient) {
    const row = await this.db.one(
      `INSERT INTO studio_food_cases(id,created_by)
      SELECT id,submitted_by FROM place_submissions p WHERE id=$1 AND submitted_by IS NOT NULL
       AND status<>'HIDDEN' AND payload->>'type' IN ('ai_extraction','source_review')
      ON CONFLICT(id) DO NOTHING RETURNING id`, [id], c,
    );
    if (row) {
      await this.db.query(
        `INSERT INTO studio_food_sources(case_id,source_id,observed_case_id,relation,decided_by)
        SELECT p.id,s.id,p.id,'same_place',p.submitted_by FROM place_submissions p
        JOIN collector_sources s ON s.id::text=p.payload->>'sourceId' WHERE p.id=$1
        ON CONFLICT DO NOTHING`, [id], c,
      );
    }
  }

  private async requireSource(sourceId: string, c: PoolClient) {
    if (!await this.db.one('SELECT 1 FROM collector_sources WHERE id=$1 AND studio_source_usable(document,false) FOR SHARE', [sourceId], c)) {
      throw new BadRequestException('FOOD_SOURCE_UNAVAILABLE');
    }
  }
}
