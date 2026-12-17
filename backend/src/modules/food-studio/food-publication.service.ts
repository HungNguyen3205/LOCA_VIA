import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import {
  ContentStatus, foodFields, foodRequiredFields, type FoodFactValue, type FoodField,
  type FoodPublication, type GeoPoint, type OpeningHours, type PublicationIssue, type VerifiedMenuItem,
} from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';
import type { FoodRevisionDto } from './food-verification.dto';
import { FoodVerificationService } from './food-verification.service';

type PublishedFact = { field: FoodField; value: FoodFactValue; source_id: string; canonical_url: string | null };
function publicUrl(input: string | null): string | null {
  if (!input) return null;
  try {
    const url = new URL(input);
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password) return null;
    if ([...url.searchParams.keys()].some((key) => /(?:^|[_-])(?:token|secret|signature|api.?key|password|auth)(?:$|[_-])/i.test(key))) return null;
    url.hash = '';
    return url.href;
  } catch { return null; }
}

@Injectable()
export class FoodPublicationService {
  constructor(private readonly db: Db, private readonly verification: FoodVerificationService, private readonly collector: CollectorService) {}

  list() { return this.verification.list(); }

  async detail(id: string) {
    // Lazily initializes earlier Task 04 submissions.
    await this.verification.detail(id);
    return this.db.tx(async (c) => {
      await this.db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY',[],c);
      return (await this.assess(id, c)).preview;
    });
  }

  async decide(id: string, action: 'publish' | 'withdraw', dto: FoodRevisionDto, actor: string) {
    const note = dto.note.trim();
    if (note.length < 3) throw new BadRequestException('FOOD_DECISION_NOTE_REQUIRED');
    await this.collector.purgeExpiredSources();
    await this.db.tx(async (c) => {
      await this.collector.lockSourceWrites(c);
      await this.verification.lockCase(id, dto.revision, c);
      await this.db.query(
        `SELECT s.id FROM collector_sources s JOIN studio_food_sources l ON l.source_id=s.id
        WHERE l.case_id=$1 AND l.relation='same_place' ORDER BY s.id FOR SHARE OF s`, [id], c,
      );
      const { preview, facts } = await this.assess(id, c);
      if (action === 'publish') {
        if (preview.status === 'published') return;
        if (preview.issues.length) throw new ConflictException('FOOD_PLACE_NOT_ELIGIBLE');
        await this.publish(id, preview.case.placeId, actor, facts, c);
      } else {
        const placeId = preview.case.placeId;
        if (!placeId) throw new ConflictException('FOOD_PLACE_NOT_PUBLISHED');
        await this.db.query("UPDATE studio_food_publications SET state='withdrawn',decided_by=$2,decided_at=now() WHERE case_id=$1", [id,actor], c);
        await this.db.query("UPDATE food_places SET status='HIDDEN',updated_at=now() WHERE id=$1", [placeId], c);
      }
      await this.db.query('UPDATE studio_food_cases SET revision=revision+1 WHERE id=$1', [id], c);
      await this.verification.log(id, actor, `publication:${action}`, note, c);
    });
    return this.detail(id);
  }

  private async assess(id: string, c: PoolClient): Promise<{ preview: FoodPublication; facts: PublishedFact[] }> {
    const detail = await this.verification.readDetail(id,c);
    const [facts, publication] = await Promise.all([
      this.db.query<PublishedFact>(`SELECT field,value,source_id,canonical_url FROM studio_active_food_facts WHERE case_id=$1 AND publishable`, [id], c),
      this.db.one<{ current: boolean; at: Date }>(
        `SELECT EXISTS(SELECT 1 FROM studio_public_food_places p WHERE p.id=s.place_id) AS "current",s.decided_at AS at
        FROM studio_food_publications s WHERE s.case_id=$1`, [id], c,
      ),
    ]);
    const verified = new Map(facts.map((fact) => [fact.field, fact.value]));
    const issues: PublicationIssue[] = [];
    if (detail.status !== ContentStatus.Approved) issues.push('review_required');
    for (const field of foodRequiredFields) if (!verified.has(field)) issues.push(`verified_${field}`);
    if (!facts.length || !facts.some((fact) => foodRequiredFields.some((field) => field === fact.field))) issues.push('publishable_source');
    if (detail.matchedPlaceId) issues.push('existing_place');
    const strongMatch = detail.matches.some((match) => match.id !== detail.placeId && match.kind === 'place' &&
      (match.comparison === 'strong' || (match.comparison === 'possible_branch' && match.signals.includes('address'))) &&
      match.placeDecision !== 'distinct');
    if (strongMatch) issues.push('unresolved_match');
    if (detail.facts.some((fact) => fact.available && fact.field === 'businessStatus' && fact.value === 'permanently_closed')) issues.push('closed_business');

    const { id: caseId,name,address,status,revision,createdAt,placeId,matchedPlaceId,placePublished,verifiedFields } = detail;
    const summary: FoodPublication['case'] = {
      id: caseId,name,address,status,revision,createdAt,placeId,matchedPlaceId,placePublished,verifiedFields,
    };
    const shown = (verified.get('coordinates') as GeoPoint | undefined) ??
      (detail.facts.find((fact) => fact.available && fact.field === 'coordinates')?.value as GeoPoint | undefined);
    return {
      preview: {
        case: summary, issues, location: shown ?? null,
        status: publication?.current ? 'published' : publication ? 'withdrawn' : !issues.length ? 'eligible' :
          detail.status === ContentStatus.Pending ? 'draft' : 'blocked',
        missingFields: foodFields.filter((field) => !verified.has(field)), publishableFields: facts.map((fact) => fact.field),
        sourceCount: new Set(facts.map((fact) => fact.source_id)).size,
        publicUrlCount: new Set(facts.map((fact) => publicUrl(fact.canonical_url)).flatMap((url) => url ? [url] : [])).size,
        updatedAt: publication?.at.toISOString() ?? null,
      },
      facts,
    };
  }

  private async publish(id: string, existing: string | null, actor: string, facts: PublishedFact[], c: PoolClient) {
    const values = new Map(facts.map((fact) => [fact.field, fact.value]));
    const { lat,lng } = values.get('coordinates') as GeoPoint;
    const price = values.get('price') as { minVnd: number | null; maxVnd: number | null } | undefined;
    const hours = values.get('hours') as OpeningHours | undefined;
    const menu = (values.get('menu') ?? []) as VerifiedMenuItem[];
    const url = (field: FoodField) => publicUrl(facts.find((fact) => fact.field === field)?.canonical_url ?? null);
    const urls = [...new Set(facts.map((fact) => publicUrl(fact.canonical_url)).flatMap((url) => url ? [url] : []))];
    const params = [
      values.get('name'), values.get('address'), values.get('district') ?? null, lat, lng, values.get('category') ?? null,
      price?.minVnd ?? null, price?.maxVnd ?? null, hours ? JSON.stringify(hours) : null,
      menu.find((item) => item.isSignature)?.name ?? null, urls, url('price'), url('hours'),
    ];
    const saved = existing
      ? await this.db.one<{ id: string }>(`UPDATE food_places SET
          name=$1,address=$2,district=$3,location=ST_SetSRID(ST_MakePoint($5,$4),4326)::geography,dish_type=$6,icon_key=$6,
          price_min_vnd=$7,price_max_vnd=$8,opening_hours=$9,signature_dish=$10,verification_sources=$11,price_source=$12,hours_source=$13,
          verified_at=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,status='APPROVED',updated_at=now()
          WHERE id=$14 AND source='data_studio' AND NOT is_demo RETURNING id`, [...params,existing], c)
      : await this.db.one<{ id: string }>(`INSERT INTO food_places(name,address,district,location,dish_type,icon_key,price_min_vnd,price_max_vnd,
          opening_hours,signature_dish,verification_sources,price_source,hours_source,verified_at,status,source)
          VALUES($1,$2,$3,ST_SetSRID(ST_MakePoint($5,$4),4326)::geography,$6,$6,$7,$8,$9,$10,$11,$12,$13,
          (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,'APPROVED','data_studio') RETURNING id`, params, c);
    if (!saved) throw new ConflictException('FOOD_PLACE_NOT_MANAGED');
    if (existing) await this.db.query('UPDATE menu_items SET studio_retired_at=now() WHERE studio_case_id=$1 AND studio_retired_at IS NULL', [id], c);
    if (menu.length) await this.db.query(
      `INSERT INTO menu_items(place_id,studio_case_id,name,price_vnd,is_signature)
        SELECT $1,$2,m.name,m."priceVnd",m."isSignature"
        FROM jsonb_to_recordset($3::jsonb) AS m(name text,"priceVnd" integer,"isSignature" boolean)`,
      [saved.id,id,JSON.stringify(menu)], c,
    );
    await this.db.query(
      `INSERT INTO studio_food_publications(case_id,place_id,state,fields,decided_by) VALUES($1,$2,'published',$3,$4)
      ON CONFLICT(case_id) DO UPDATE SET state='published',fields=EXCLUDED.fields,decided_by=EXCLUDED.decided_by,decided_at=now()`,
      [id,saved.id,facts.map((fact) => fact.field),actor], c,
    );
    await this.db.query('UPDATE studio_food_cases SET place_id=$2 WHERE id=$1', [id,saved.id], c);
  }
}
