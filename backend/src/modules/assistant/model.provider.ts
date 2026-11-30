import { Injectable } from '@nestjs/common';
import type { ParsedIntent } from '@locavia/shared';

/**
 * Kết nối mô hình AI:
 *  - LLM qua API (AI_BASE_URL / AI_API_KEY / AI_MODEL), hoặc
 *  - ml/inference (Python, tự host) qua INFERENCE_URL sau khi train trong ml/
 */
@Injectable()
export class ModelProvider {
  async parseQuery(message: string): Promise<ParsedIntent> {
    // TODO: gọi model thật. Trả về intent rỗng để luồng không gãy khi chưa cấu hình.
    void message;
    return { intent: 'unknown' };
  }

  async explain(message: string, contextJson: string, locale: 'vi' | 'en'): Promise<string> {
    // TODO: sinh câu trả lời CHỈ dựa trên contextJson; thiếu thông tin thì nói "chưa có".
    void message;
    void contextJson;
    return locale === 'vi' ? 'Tính năng AI đang được phát triển.' : 'AI assistant is under development.';
  }
}
