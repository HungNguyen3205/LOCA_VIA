import { Injectable } from '@nestjs/common';
import type { AssistantAskRequest, AssistantAskResponse, PlaceSearchQuery } from '@locavia/shared';
import { PlacesService } from '../places/places.service';
import { ModelProvider } from './model.provider';

/**
 * 1. Model hiểu câu hỏi → điều kiện tìm kiếm
 * 2. PlacesService lọc dữ liệu ĐÃ DUYỆT trong database
 * 3. Model giải thích kết quả, chỉ dựa trên dữ liệu trả về
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly places: PlacesService,
    private readonly model: ModelProvider,
  ) {}

  async ask({ message, locale }: AssistantAskRequest): Promise<AssistantAskResponse> {
    // TODO: kiểm tra quota AI_DAILY_QUOTA_PER_USER
    const parsed = await this.model.parseQuery(message);
    const query: PlaceSearchQuery = {
      dish: parsed.dish,
      district: parsed.district,
      minPriceVnd: parsed.min_price_vnd,
      maxPriceVnd: parsed.max_price_vnd,
      openNow: parsed.open_now,
      limit: 5,
    };
    const places = await this.places.search(query);
    const answer = await this.model.explain(message, JSON.stringify(places), locale);
    return { parsed, query, places, answer };
  }
}
