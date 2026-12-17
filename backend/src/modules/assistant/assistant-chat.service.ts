import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Db } from '../../database/db.service';
import { AssistantCatalogService } from './assistant-catalog.service';
import type { AssistantChatDto } from './assistant-chat.dto';

/**
 * Cổng duy nhất tới dịch vụ AI (ml/inference): trình duyệt KHÔNG gọi thẳng Python.
 * - Cần đăng nhập (AuthGuard) + giới hạn tần suất (controller) + hạn mức lượt/ngày (AI_DAILY_QUOTA_PER_USER).
 * - Gửi kèm danh mục quán đang công khai trong DB → AI chỉ gợi ý quán đã duyệt.
 * - Vị trí người dùng chỉ được chuyển tiếp, không lưu, không ghi log (RULE-03). Không lưu nội dung câu hỏi.
 */
@Injectable()
export class AssistantChatService {
  private readonly logger = new Logger('AssistantChat');
  private readonly baseUrl: string;
  private readonly quota: number;
  private readonly timeoutMs: number;

  constructor(
    config: ConfigService,
    private readonly db: Db,
    private readonly catalog: AssistantCatalogService,
  ) {
    this.baseUrl = (config.get<string>('INFERENCE_URL') || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const q = Number(config.get('AI_DAILY_QUOTA_PER_USER') ?? 20);
    this.quota = Number.isFinite(q) && q > 0 ? Math.floor(q) : 20;
    // Mô hình chạy CPU có thể chậm; proxy Next.js chờ tối đa 60 s (next.config.ts)
    const t = Number(config.get('AI_CHAT_TIMEOUT_MS') ?? 55_000);
    this.timeoutMs = Number.isFinite(t) && t >= 1000 ? Math.min(t, 58_000) : 55_000;
  }

  async chat(userId: string, dto: AssistantChatDto): Promise<unknown> {
    if (dto.messages[dto.messages.length - 1].role !== 'user') throw new BadRequestException('LAST_MESSAGE_MUST_BE_USER');
    await this.takeQuota(userId);
    try {
      const catalog = await this.catalog.build();
      const res = await fetch(`${this.baseUrl}/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: dto.messages, user_location: dto.user_location ?? null, catalog }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
      if (res.ok && body) return body;
      // Không ghi nội dung request (có thể chứa vị trí) – chỉ ghi mã lỗi
      this.logger.warn(`AI service trả ${res.status}`);
      if (res.status === 503 && body?.detail === 'MODEL_NOT_LOADED') throw new ServiceUnavailableException('AI_MODEL_NOT_LOADED');
      if (res.status === 400 || res.status === 422) throw new BadRequestException('AI_BAD_REQUEST');
      throw new ServiceUnavailableException('AI_UNAVAILABLE');
    } catch (e) {
      await this.refundQuota(userId);
      if (e instanceof HttpException) throw e;
      const timeout = (e as Error)?.name === 'TimeoutError';
      this.logger.warn(timeout ? 'AI service quá thời gian chờ' : 'Không kết nối được AI service');
      throw new ServiceUnavailableException(timeout ? 'AI_TIMEOUT' : 'AI_UNAVAILABLE');
    }
  }

  /** Tăng lượt dùng hôm nay (giờ Việt Nam) một cách nguyên tử; hết lượt → 429 */
  private async takeQuota(userId: string) {
    const row = await this.db.one<{ count: number }>(
      `INSERT INTO assistant_usage (user_id, day, count) VALUES ($1, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 1)
       ON CONFLICT (user_id, day) DO UPDATE SET count = assistant_usage.count + 1 WHERE assistant_usage.count < $2
       RETURNING count`,
      [userId, this.quota],
    );
    if (!row) throw new HttpException({ statusCode: 429, message: 'AI_QUOTA_EXCEEDED', limit: this.quota }, HttpStatus.TOO_MANY_REQUESTS);
  }

  /** Lỗi phía AI không tính vào lượt của người dùng */
  private async refundQuota(userId: string) {
    await this.db
      .query(
        `UPDATE assistant_usage SET count = count - 1
         WHERE user_id = $1 AND day = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AND count > 0`,
        [userId],
      )
      .catch(() => undefined);
  }
}
