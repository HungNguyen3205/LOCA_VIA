import { Injectable } from '@nestjs/common';
import { ContentStatus, type PlaceSubmissionRecord } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { Db } from '../../database/db.service';
import { CollectorService } from '../collector/collector.service';

@Injectable()
export class SubmissionsService {
  constructor(private readonly db: Db, private readonly collector: CollectorService) {}

  async findAll() {
    await this.collector.purgeExpiredSources();
    return this.db.query<PlaceSubmissionRecord>(
      `SELECT id, submitted_by AS "submittedBy", payload, status, reviewed_by AS "reviewedBy",
        reviewed_at AS "reviewedAt", created_at AS "createdAt"
      FROM place_submissions WHERE status NOT IN ('HIDDEN') ORDER BY created_at DESC, id DESC LIMIT 60`,
    );
  }

  async stageExtraction(adminId: string, payload: Record<string, unknown>, client: PoolClient) {
    const inserted = await this.db.one<{ id: string }>(
      'INSERT INTO place_submissions(submitted_by,payload,status) VALUES($1,$2,$3) RETURNING id',
      [adminId, payload, ContentStatus.Pending], client,
    );
    await this.db.query(
      "INSERT INTO moderation_logs(admin_id,target_type,target_id,action) VALUES($1,'submission',$2,'stage_extraction')",
      [adminId, inserted!.id], client,
    );
    return inserted!.id;
  }
}
