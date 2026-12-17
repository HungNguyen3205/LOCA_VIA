import { type FoodMatch, type GeoPoint } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { searchKey } from '../collector/collector-policy';

const addressKey = (value: string) => searchKey(value.replace(/\b(?:p|q|tp)\.\s*/gi, ''))
  .replace(/\b(?:duong|phuong|quan|thanh pho|da nang)\b/g, '').replace(/\s+/g, ' ').trim();

const similar = (a: string, b: string) => {
  if (a === b) return !!a;
  const left = new Set(a.split(' '));
  const right = new Set(b.split(' '));
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared >= 2 && shared / new Set([...left, ...right]).size >= 0.67;
};

type MatchRow = Pick<FoodMatch, 'kind' | 'id' | 'name' | 'address' | 'district' | 'distanceMeters' | 'sourceId' | 'placeDecision'> & {
  aliases?: string | null;
  relation?: FoodMatch['relation'];
};

export async function findFoodMatches(db: Db, client: PoolClient, input: {
  id: string; name: string | null; aliases: string | null; address: string | null; point: GeoPoint | null;
}): Promise<FoodMatch[]> {
  if (!input.name && !input.address && !input.point) return [];
  const names = [input.name, ...(input.aliases?.split(';') ?? [])].filter((v): v is string => !!v).map(searchKey);
  const tokens = [...new Set(names.join(' ').split(' '))].filter((word) => word.length >= 2);
  const address = addressKey(input.address ?? '');
  const candidateRows = await db.query<MatchRow>(
    `WITH pos AS (
      SELECT CASE WHEN $4::float8 IS NOT NULL AND $5::float8 IS NOT NULL
        THEN ST_SetSRID(ST_MakePoint($5,$4),4326)::geography END AS point
    ), options AS (
      SELECT 'place' AS kind, p.id, p.name, p.name_en AS aliases,p.address,p.district,
        CASE WHEN pos.point IS NOT NULL THEN round(ST_Distance(p.location,pos.point))::int END AS "distanceMeters",
        NULL::uuid AS "sourceId", NULL::text AS relation, m.decision AS "placeDecision"
      FROM food_places p CROSS JOIN pos
      LEFT JOIN studio_food_place_matches m ON m.case_id=$1 AND m.place_id=p.id
      WHERE NOT p.is_demo
       AND (unaccent(lower(p.name)) LIKE ANY($2::text[]) OR unaccent(lower(p.address)) LIKE ANY($3::text[])
         OR ST_DWithin(p.location,pos.point,120))
      ORDER BY m.decision DESC NULLS LAST, CASE WHEN pos.point IS NOT NULL THEN ST_Distance(p.location,pos.point) END NULLS LAST, p.id
      LIMIT 150
    ), submissions AS (
      SELECT 'submission' AS kind, p.id, coalesce(n.value#>>'{}',p.payload->>'name',s.document->>'title') AS name,
        p.payload #>> '{draft,fields,aliases}' AS aliases,
        coalesce(a.value#>>'{}',p.payload#>>'{normalized,address}') AS address,
        coalesce(d.value#>>'{}',p.payload#>>'{normalized,district}') AS district,
        CASE WHEN pos.point IS NOT NULL AND g.value IS NOT NULL THEN round(ST_Distance(
          ST_SetSRID(ST_MakePoint((g.value->>'lng')::float8,(g.value->>'lat')::float8),4326)::geography,pos.point))::int END AS "distanceMeters",
        s.id AS "sourceId", l.relation, NULL::text AS "placeDecision"
      FROM place_submissions p CROSS JOIN pos
      JOIN collector_sources s ON s.id::text=p.payload->>'sourceId' AND studio_source_usable(s.document,false)
      LEFT JOIN studio_active_food_facts n ON n.case_id=p.id AND n.field='name'
      LEFT JOIN studio_active_food_facts a ON a.case_id=p.id AND a.field='address'
      LEFT JOIN studio_active_food_facts d ON d.case_id=p.id AND d.field='district'
      LEFT JOIN studio_active_food_facts g ON g.case_id=p.id AND g.field='coordinates'
      LEFT JOIN studio_food_sources l ON l.case_id=$1 AND l.source_id=s.id AND l.observed_case_id=p.id
      WHERE p.id<>$1 AND p.status IN('PENDING','APPROVED')
      AND (l.case_id IS NOT NULL OR unaccent(lower(coalesce(n.value#>>'{}',p.payload->>'name',s.document->>'title'))) LIKE ANY($2::text[])
        OR unaccent(lower(coalesce(a.value#>>'{}',p.payload#>>'{normalized,address}'))) LIKE ANY($3::text[])
        OR (pos.point IS NOT NULL AND g.value IS NOT NULL AND ST_DWithin(
          ST_SetSRID(ST_MakePoint((g.value->>'lng')::float8,(g.value->>'lat')::float8),4326)::geography,pos.point,120)))
      ORDER BY l.decided_at DESC NULLS LAST,p.created_at DESC LIMIT 150
    ) SELECT * FROM options UNION ALL SELECT * FROM submissions`,
    [input.id, tokens.slice(0, 16).map((word) => '%' + word + '%'), address.split(' ').filter((word) => word.length >= 3).slice(0, 12).map((word) => '%' + word + '%'),
      input.point?.lat ?? null, input.point?.lng ?? null], client,
  );
  const matches = candidateRows.flatMap((row): FoodMatch[] => {
    if (!row.name) return [];
    const variants = [row.name, ...(row.aliases?.split(';') ?? [])].map(searchKey);
    const sameName = names.some((name) => variants.some((variant) => similar(name, variant)));
    const otherAddress = addressKey(row.address ?? '');
    const sameAddress = !!address && !!otherAddress && address === otherAddress;
    const number = address.match(/^\d+[a-z]?/)?.[0];
    const otherNumber = otherAddress.match(/^\d+[a-z]?/)?.[0];
    const addressConflict = !!number && !!otherNumber && number !== otherNumber;
    const close = row.distanceMeters != null && row.distanceMeters <= 70;
    const far = row.distanceMeters != null && row.distanceMeters > 180;
    const signals: FoodMatch['signals'] = [];
    if (sameName) signals.push('name');
    if (sameAddress) signals.push('address');
    if (close) signals.push('nearby');
    if (far) signals.push('distance_conflict');
    if (addressConflict) signals.push('address_conflict');
    if (!sameName && !sameAddress && !close && !row.relation && !row.placeDecision) return [];
    return [{
      kind: row.kind, id: row.id, name: row.name, address: row.address || null, district: row.district,
      sourceId: row.sourceId, relation: row.relation ?? undefined, placeDecision: row.placeDecision ?? undefined,
      distanceMeters: row.distanceMeters, signals,
      comparison: sameName && (far || addressConflict) ? 'possible_branch' :
        sameName && (sameAddress || close) ? 'strong' : 'potential',
    }];
  });
  const priority = (match: FoodMatch) => match.comparison === 'strong' ? 0 : match.comparison === 'potential' ? 1 : 2;
  return matches.sort((a, b) => priority(a) - priority(b) || b.signals.length - a.signals.length).slice(0, 20);
}
