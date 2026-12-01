import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ContentStatus, FeedbackDto, PublicFeedback } from '@locavia/shared';
import { Db } from '../../database/db.service';
import { CheckinsService } from '../checkins/checkins.service';
import { isUuid, PlacesService, showDemoPlaces } from '../places/places.service';
import type { CreateFeedbackDto, UpdateFeedbackDto } from './feedback.dto';

interface FeedbackRow {
  id: string;
  place_id: string;
  place_name: string;
  user_id: string;
  rating: number;
  text: string | null;
  status: ContentStatus;
  review_note: string | null;
  created_at: Date;
  author_email?: string;
}

const SELECT = `SELECT f.id, f.place_id, p.name AS place_name, f.user_id, f.rating, f.text, f.status, f.review_note, f.created_at
                FROM feedback f JOIN food_places p ON p.id = f.place_id`;

/**
 * Feedback sau check-in hợp lệ (FR-10..12):
 * - RULE-01: chỉ tạo khi có check-in của CHÍNH người dùng, còn hạn; 1 feedback / check-in.
 * - RULE-04: tạo ra ở trạng thái PENDING; chỉ APPROVED mới công khai + được tính điểm.
 * - Người dùng chỉ xem/sửa feedback của mình, và chỉ sửa khi còn PENDING.
 * Ảnh/video (media) chưa làm trong Alpha.
 */
@Injectable()
export class FeedbackService {
  constructor(
    private readonly db: Db,
    private readonly checkins: CheckinsService,
    private readonly places: PlacesService,
  ) {}

  async create(userId: string, dto: CreateFeedbackDto): Promise<FeedbackDto> {
    const checkIn = await this.checkins.findReviewable(userId, dto.checkInId);
    if (!checkIn) throw new ForbiddenException('VALID_CHECKIN_REQUIRED');
    const text = dto.text?.trim() || null;
    try {
      const row = await this.db.one<{ id: string }>(
        `INSERT INTO feedback (user_id, place_id, checkin_id, rating, text, status) VALUES ($1, $2, $3, $4, $5, 'PENDING') RETURNING id`,
        [userId, checkIn.placeId, checkIn.id, dto.rating, text],
      );
      return this.getOwn(userId, row!.id);
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new ConflictException('FEEDBACK_EXISTS');
      throw e;
    }
  }

  async listMine(userId: string): Promise<FeedbackDto[]> {
    const rows = await this.db.query<FeedbackRow>(`${SELECT} WHERE f.user_id = $1 ORDER BY f.created_at DESC LIMIT 100`, [userId]);
    return rows.map(toDto);
  }

  async getOwn(userId: string, id: string): Promise<FeedbackDto> {
    const row = isUuid(id) ? await this.db.one<FeedbackRow>(`${SELECT} WHERE f.id = $1`, [id]) : null;
    // Feedback của người khác → 404 (không tiết lộ là có tồn tại)
    if (!row || row.user_id !== userId) throw new NotFoundException('FEEDBACK_NOT_FOUND');
    return toDto(row);
  }

  async updateOwn(userId: string, id: string, dto: UpdateFeedbackDto): Promise<FeedbackDto> {
    const current = await this.getOwn(userId, id);
    if (current.status !== 'PENDING') throw new ConflictException('FEEDBACK_LOCKED');
    await this.db.query(
      `UPDATE feedback SET rating = coalesce($3, rating), text = CASE WHEN $4::boolean THEN $5 ELSE text END, updated_at = now()
       WHERE id = $1 AND user_id = $2 AND status = 'PENDING'`,
      [id, userId, dto.rating ?? null, dto.text !== undefined, dto.text?.trim() || null],
    );
    return this.getOwn(userId, id);
  }

  /** Công khai: chỉ feedback APPROVED của quán công khai; không lộ email */
  async listPublic(placeId: string): Promise<PublicFeedback[]> {
    if (!isUuid(placeId)) return [];
    const rows = await this.db.query<{ id: string; rating: number; text: string | null; display_name: string | null; created_at: Date }>(
      `SELECT f.id, f.rating, f.text, pr.display_name, f.created_at
       FROM feedback f JOIN food_places p ON p.id = f.place_id
       LEFT JOIN profiles pr ON pr.user_id = f.user_id
       WHERE f.place_id = $1 AND f.status = 'APPROVED' AND p.status = 'APPROVED' AND ($2 OR NOT p.is_demo)
       ORDER BY f.created_at DESC LIMIT 50`,
      [placeId, showDemoPlaces()],
    );
    return rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      text: r.text,
      authorName: r.display_name?.trim() || 'Thành viên Locavia',
      createdAt: r.created_at.toISOString(),
    }));
  }

  // ===== Admin (moderation) =====
  async adminList(status: ContentStatus = 'PENDING' as ContentStatus): Promise<FeedbackDto[]> {
    const rows = await this.db.query<FeedbackRow>(
      `SELECT f.id, f.place_id, p.name AS place_name, f.user_id, f.rating, f.text, f.status, f.review_note, f.created_at, u.email AS author_email
       FROM feedback f JOIN food_places p ON p.id = f.place_id JOIN users u ON u.id = f.user_id
       WHERE f.status = $1 ORDER BY f.created_at ASC LIMIT 100`,
      [status],
    );
    return rows.map((r) => ({ ...toDto(r), authorEmail: r.author_email }));
  }

  async moderate(adminId: string, id: string, action: 'approve' | 'reject', note?: string) {
    if (!isUuid(id)) throw new NotFoundException('FEEDBACK_NOT_FOUND');
    const status = action === 'approve' ? 'APPROVED' : 'REJECTED';
    return this.db.tx(async (c) => {
      const row = await this.db.one<{ place_id: string }>(
        `UPDATE feedback SET status = $2, reviewed_by = $3, reviewed_at = now(), review_note = $4, updated_at = now()
         WHERE id = $1 RETURNING place_id`,
        [id, status, adminId, note?.trim() || null],
        c,
      );
      if (!row) throw new NotFoundException('FEEDBACK_NOT_FOUND');
      await this.places.recomputeRating(row.place_id, c);
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action, note) VALUES ($1, 'feedback', $2, $3, $4)`,
        [adminId, id, action, note?.trim() || null],
        c,
      );
      return { id, status };
    });
  }
}

function toDto(r: FeedbackRow): FeedbackDto {
  return {
    id: r.id,
    placeId: r.place_id,
    placeName: r.place_name,
    rating: r.rating,
    text: r.text,
    status: r.status,
    reviewNote: r.review_note,
    createdAt: r.created_at.toISOString(),
  };
}
