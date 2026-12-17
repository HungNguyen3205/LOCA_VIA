import { Injectable, Logger, UnprocessableEntityException } from '@nestjs/common';
import type { CheckInHistoryItem, CheckInResult } from '@locavia/shared';
import { Db } from '../../database/db.service';
import { isUuid, PlacesService } from '../places/places.service';
import type { CheckInDto } from './checkins.dto';
import { CHECKIN_REUSE_MINUTES, checkinMaxAccuracy, checkinRadius, FEEDBACK_WINDOW_DAYS } from './geo-verification';

/** Check-in GPS (FR-09, RULE-02, RULE-03) + lịch sử (FR-12) */
@Injectable()
export class CheckinsService {
  private readonly logger = new Logger('Checkins');

  constructor(
    private readonly db: Db,
    private readonly places: PlacesService,
  ) {}

  async create(userId: string, dto: CheckInDto): Promise<CheckInResult> {
    const radius = checkinRadius();
    const maxAccuracy = checkinMaxAccuracy();
    const fail = (reason: CheckInResult['reason'], extra: Partial<CheckInResult> = {}) => {
      // Log chỉ ghi lý do – không ghi toạ độ (RULE-03)
      this.logger.log(`check-in rejected: ${reason}`);
      return new UnprocessableEntityException({ ok: false, reason, radiusMeters: radius, maxAccuracyMeters: maxAccuracy, ...extra });
    };

    if (!(await this.places.isCheckinable(dto.placeId))) throw fail('PLACE_NOT_FOUND');
    if (dto.accuracy > maxAccuracy) throw fail('LOW_ACCURACY');

    // Toạ độ chỉ dùng trong câu truy vấn này, không ghi vào bảng nào
    const geo = await this.db.one<{ distance: number; within: boolean }>(
      `SELECT ST_Distance(location, pt) AS distance, ST_DWithin(location, pt, $4) AS within
       FROM studio_public_food_places, LATERAL (SELECT ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography AS pt) q
       WHERE id = $1`,
      [dto.placeId, dto.lng, dto.lat, radius],
    );
    if (!geo) throw fail('PLACE_NOT_FOUND');
    const distance = Math.round(Number(geo.distance) * 10) / 10;
    if (!geo.within) throw fail('TOO_FAR', { distanceMeters: Math.round(distance) });

    const recent = await this.db.one<{ id: string; distance_meters: string }>(
      `SELECT id, distance_meters FROM check_ins
       WHERE user_id = $1 AND place_id = $2 AND created_at > now() - make_interval(mins => $3)
       ORDER BY created_at DESC LIMIT 1`,
      [userId, dto.placeId, CHECKIN_REUSE_MINUTES],
    );
    if (recent) {
      return { ok: true, checkInId: recent.id, distanceMeters: Number(recent.distance_meters), radiusMeters: radius, reused: true };
    }

    const row = await this.db.one<{ id: string }>(
      `INSERT INTO check_ins (user_id, place_id, distance_meters, accuracy_meters) VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, dto.placeId, distance, Math.min(32767, Math.round(dto.accuracy))],
    );
    return { ok: true, checkInId: row!.id, distanceMeters: distance, radiusMeters: radius };
  }

  async history(userId: string): Promise<CheckInHistoryItem[]> {
    const rows = await this.db.query<{
      id: string;
      place_id: string;
      place_name: string;
      distance_meters: string;
      created_at: Date;
      fb_id: string | null;
      fb_status: string | null;
      fb_rating: number | null;
      can_review: boolean;
    }>(
      `SELECT c.id, c.place_id, p.name AS place_name, c.distance_meters, c.created_at,
              f.id AS fb_id, f.status AS fb_status, f.rating AS fb_rating,
              (f.id IS NULL AND c.created_at > now() - make_interval(days => $2)) AS can_review
       FROM check_ins c JOIN food_places p ON p.id = c.place_id
       LEFT JOIN feedback f ON f.checkin_id = c.id
       WHERE c.user_id = $1 ORDER BY c.created_at DESC LIMIT 100`,
      [userId, FEEDBACK_WINDOW_DAYS],
    );
    return rows.map((r) => ({
      id: r.id,
      placeId: r.place_id,
      placeName: r.place_name,
      distanceMeters: Number(r.distance_meters),
      createdAt: r.created_at.toISOString(),
      feedback: r.fb_id ? { id: r.fb_id, status: r.fb_status!, rating: r.fb_rating! } : null,
      canReview: r.can_review,
    }));
  }

  /**
   * Dùng cho feedback (RULE-01): check-in phải là của chính người dùng, còn trong hạn gửi feedback.
   * Trả null nếu không hợp lệ.
   */
  async findReviewable(userId: string, checkInId: string): Promise<{ id: string; placeId: string } | null> {
    if (!isUuid(checkInId)) return null;
    const r = await this.db.one<{ id: string; place_id: string }>(
      `SELECT id, place_id FROM check_ins WHERE id = $1 AND user_id = $2 AND created_at > now() - make_interval(days => $3)`,
      [checkInId, userId, FEEDBACK_WINDOW_DAYS],
    );
    return r ? { id: r.id, placeId: r.place_id } : null;
  }
}
