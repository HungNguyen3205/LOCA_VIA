import { Injectable } from '@nestjs/common';
import type { FoodCoverageGroup, FoodIntelligenceOverview } from '@locavia/shared';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';
import { PlacesService } from '../places/places.service';

@Injectable()
export class FoodIntelligenceService {
  constructor(private readonly db: Db, private readonly collector: CollectorService, private readonly places: PlacesService) {}

  async overview(): Promise<FoodIntelligenceOverview> {
    const scoring = { weights: this.collector.getRelevanceWeights(), threshold: this.places.localRecommendationThreshold() };
    return this.db.tx(async (c) => {
      await this.db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY',[],c);
      const [headline,byDish,byArea,missing,stale,sources,legacy,opportunities] = await Promise.all([
        this.db.one<{ total: number; managed: number; high: number; medium: number; low: number; unknown: number }>(
          `SELECT count(*)::int AS total,count(case_id)::int AS managed,
            count(*) FILTER(WHERE score>=65)::int AS high,count(*) FILTER(WHERE score BETWEEN 35 AND 64)::int AS medium,
            count(*) FILTER(WHERE score<35)::int AS low,count(*) FILTER(WHERE score IS NULL)::int AS unknown
          FROM (SELECT case_id,studio_local_score(characteristics,$1::jsonb) AS score FROM studio_food_public_evidence) d`,
          [JSON.stringify(scoring.weights)],c,
        ),
        this.groups('dish_type',c),
        this.groups('district',c),
        this.db.query<FoodIntelligenceOverview['missing'][number]>(
          `SELECT q.field,count(*)::int AS count
          FROM studio_public_food_places p JOIN studio_food_public_evidence e ON e.place_id=p.id
          CROSS JOIN LATERAL (VALUES
            ('category',p.dish_type IS NULL),('district',p.district IS NULL),
            ('price',p.price_min_vnd IS NULL AND p.price_max_vnd IS NULL),('hours',p.opening_hours IS NULL),
            ('menu',NOT EXISTS(SELECT 1 FROM menu_items m WHERE m.place_id=p.id AND m.studio_retired_at IS NULL)),
            ('businessStatus',e.business_status IS NULL),('regionalCuisine',NOT ('regionalCuisine'=ANY(e.characteristics)))
          ) q(field,missing)
          WHERE q.missing GROUP BY q.field ORDER BY count DESC,q.field`,[],c,
        ),
        this.db.query<FoodIntelligenceOverview['stale'][number]>(
          `SELECT r.field,count(*)::int AS count FROM studio_food_rechecks r
          JOIN studio_public_food_places p ON p.id=r.place_id WHERE r.state='open' GROUP BY r.field ORDER BY count DESC,r.field`,[],c,
        ),
        this.db.query<FoodIntelligenceOverview['sources'][number]>(
          `SELECT f.platform,count(DISTINCT f.source_id)::int AS count
          FROM studio_food_public_evidence e JOIN studio_food_publications pub ON pub.case_id=e.case_id
          JOIN studio_active_food_facts f ON f.case_id=pub.case_id AND f.field=ANY(pub.fields) AND f.publishable
          GROUP BY f.platform ORDER BY count DESC,f.platform`,[],c,
        ),
        this.db.one<{ count: number }>(
          `SELECT count(DISTINCT url)::int AS count FROM studio_public_food_places p
          CROSS JOIN LATERAL unnest(p.verification_sources) url
          WHERE NOT EXISTS(SELECT 1 FROM studio_food_publications pub WHERE pub.place_id=p.id)`,[],c,
        ),
        this.db.query<FoodIntelligenceOverview['opportunities'][number]>(
          `SELECT p.district AS area,q.field,count(*)::int AS count
          FROM studio_public_food_places p JOIN studio_food_public_evidence e ON e.place_id=p.id
          CROSS JOIN LATERAL (VALUES ('category',p.dish_type IS NULL),('regionalCuisine',NOT ('regionalCuisine'=ANY(e.characteristics))),
            ('price',p.price_min_vnd IS NULL AND p.price_max_vnd IS NULL),('hours',p.opening_hours IS NULL),
            ('businessStatus',e.business_status IS NULL)) q(field,missing)
          WHERE q.missing GROUP BY p.district,q.field ORDER BY count DESC,p.district NULLS LAST,q.field LIMIT 20`,[],c,
        ),
      ]);
      const { total,managed,high,medium,low,unknown } = headline!;
      return { total,managed,byDish,byArea,missing,stale,sources,legacyReferenceCount:legacy!.count,
        relevance:{high,medium,low,unknown},opportunities,scoring };
    });
  }

  private groups(field: 'dish_type' | 'district', c: Parameters<Db['query']>[2]) {
    return this.db.query<FoodCoverageGroup>(
      `SELECT p.${field} AS label,count(*)::int AS count,
        count(*) FILTER(WHERE p.price_min_vnd IS NOT NULL OR p.price_max_vnd IS NOT NULL)::int AS "withPrice",
        count(*) FILTER(WHERE p.opening_hours IS NOT NULL)::int AS "withHours",
        count(*) FILTER(WHERE cardinality(e.characteristics)>0)::int AS "withLocalEvidence"
      FROM studio_public_food_places p JOIN studio_food_public_evidence e ON e.place_id=p.id
      GROUP BY p.${field} ORDER BY count DESC,p.${field} NULLS LAST`,[],c,
    );
  }
}
