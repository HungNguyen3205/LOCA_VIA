import { PlaceSearchQuery, PlaceSummary } from './places';

/** Output của bước "hiểu yêu cầu" (query understanding) */
export interface ParsedIntent {
  intent: 'search_places' | 'plan_food_tour' | 'unknown';
  dish?: string;
  max_price_vnd?: number;
  min_price_vnd?: number;
  district?: string;
  open_now?: boolean;
}

export interface AssistantAskRequest {
  message: string;
  locale: 'vi' | 'en';
}

export interface AssistantAskResponse {
  parsed: ParsedIntent;
  query: PlaceSearchQuery;
  places: PlaceSummary[];
  answer: string;
  /** Thông tin còn thiếu trong database (không tự bịa) */
  missing?: string[];
}
