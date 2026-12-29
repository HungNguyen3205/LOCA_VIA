import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { recheckFields, type FoodRecheck, type RecheckField } from '@locavia/shared';
import { ConfigService } from '@nestjs/config';
import { Db } from '../../database/db.service';
import type { RecheckDecisionDto } from './food-automation.dto';

const defaults: Record<RecheckField,number> = { price: 45, hours: 30, address: 180, businessStatus: 45 };

@Injectable()
export class FoodRecheckService {
  readonly days: Record<RecheckField,number>;
  constructor(private readonly db: Db, config: ConfigService) {
    this.days = { ...defaults };
    try {
      const configured = JSON.parse(config.get<string>('FOOD_STUDIO_STALE_DAYS') || '{}') as Record<string, unknown>;
      for (const field of recheckFields) {
        const value = configured?.[field];
        if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 730) this.days[field] = value;
      }
    } catch { /* Defaults apply when the optional configuration is invalid. */ }
  }

  async scan() {
    const inserted = await this.db.query(
      `WITH clocks AS (
        SELECT p.id AS place_id,pub.case_id,f.field,f.verified_at AS at
        FROM studio_public_food_places p JOIN studio_food_publications pub ON pub.place_id=p.id
        JOIN studio_active_food_facts f ON f.case_id=pub.case_id AND f.field=ANY(pub.fields)
        WHERE f.field=ANY($1::text[])
        UNION ALL
        SELECT p.id,NULL::uuid,q.field,(p.verified_at::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS at
        FROM studio_public_food_places p CROSS JOIN LATERAL (
          VALUES ('address',true),('businessStatus',true),('price',p.price_min_vnd IS NOT NULL OR p.price_max_vnd IS NOT NULL),
                 ('hours',p.opening_hours IS NOT NULL)
        ) q(field,available)
        WHERE q.available AND NOT EXISTS (SELECT 1 FROM studio_food_publications x WHERE x.place_id=p.id)
      )
      INSERT INTO studio_food_rechecks(place_id,case_id,field,previous_at,reason,trigger_key)
      SELECT o.place_id,o.case_id,o.field,o.at,'age','age:' || extract(epoch from o.at)::text
      FROM clocks o JOIN unnest($1::text[],$2::int[]) policy(field,days) USING(field)
      WHERE o.at < now()-make_interval(days=>policy.days)
      ON CONFLICT DO NOTHING RETURNING id`,
      [recheckFields,recheckFields.map((field) => this.days[field])],
    );
    return { added: inserted.length };
  }

  async sourceChanged(sourceId: string, hash: string) {
    await this.db.query(
      `INSERT INTO studio_food_rechecks(place_id,case_id,field,previous_at,reason,trigger_key)
      SELECT pub.place_id,f.case_id,f.field,f.verified_at,'source_changed',$3
      FROM studio_active_food_facts f JOIN studio_food_publications pub ON pub.case_id=f.case_id AND f.field=ANY(pub.fields)
      JOIN studio_public_food_places p ON p.id=pub.place_id
      WHERE f.source_id=$1 AND f.field=ANY($2::text[]) ON CONFLICT DO NOTHING`,
      [sourceId,recheckFields,'refresh:' + hash],
    );
  }

  list() {
    return this.db.query<FoodRecheck>(
      `SELECT r.id,r.place_id AS "placeId",r.case_id AS "caseId",p.name,r.field,r.reason,r.state,
        r.previous_at AS "previousAt",r.created_at AS "createdAt",r.note
      FROM studio_food_rechecks r JOIN food_places p ON p.id=r.place_id ORDER BY (r.state='open') DESC,r.created_at DESC LIMIT 120`,
    );
  }

  async decide(id: string, actor: string, dto: RecheckDecisionDto) {
    if (dto.note.trim().length < 3) throw new BadRequestException('FOOD_DECISION_NOTE_REQUIRED');
    return this.db.tx(async (c) => {
      const item = await this.db.one<{ case_id: string | null; field: string; created_at: Date; state: string }>(
        'SELECT case_id,field,created_at,state FROM studio_food_rechecks WHERE id=$1 FOR UPDATE', [id], c,
      );
      if (!item) throw new NotFoundException('RECHECK_NOT_FOUND');
      if (item.state !== 'open') throw new ConflictException('RECHECK_ALREADY_DECIDED');
      if (dto.state === 'verified' && (!item.case_id || !await this.db.one(
        'SELECT 1 FROM studio_active_food_facts WHERE case_id=$1 AND field=$2 AND verified_at>$3', [item.case_id,item.field,item.created_at], c,
      ))) throw new ConflictException('RECHECK_REQUIRES_NEW_VERIFICATION');
      await this.db.query(
        'UPDATE studio_food_rechecks SET state=$2,resolved_by=$3,resolved_at=now(),note=$4 WHERE id=$1',
        [id,dto.state,actor,dto.note.trim()], c,
      );
      return { id, state: dto.state };
    });
  }
}
