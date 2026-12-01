import { ContentStatus } from '../enums';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PlaceSummary {
  id: string;
  name: string;
  address: string;
  location: GeoPoint;
  district?: string;
  dishType?: string;
  /** Key icon minh họa món ăn trên bản đồ, vd: "mi-quang", "ca-phe" */
  iconKey?: string;
  priceMinVnd?: number | null;
  priceMaxVnd?: number | null;
  ratingAvg?: number | null;
  ratingCount?: number;
  /** Ảnh bìa (URL ảnh nhóm chụp / người dùng gửi đã duyệt – RULE-05). null = chưa có */
  coverPhoto?: string | null;
  distanceMeters?: number;
}

export interface PlaceDetail extends PlaceSummary {
  description?: string | null;
  /** null = chưa có thông tin (không tự tạo nội dung) */
  openingHours?: Record<string, string> | null;
  photos: string[];
  menu: { name: string; priceVnd?: number | null; isSignature?: boolean }[];
  status: ContentStatus;
}

/** Hợp đồng tìm kiếm dùng chung giữa frontend, backend và module assistant */
export interface PlaceSearchQuery {
  q?: string;
  dish?: string;
  district?: string;
  minPriceVnd?: number;
  maxPriceVnd?: number;
  openNow?: boolean;
  near?: GeoPoint;
  sort?: 'relevance' | 'distance' | 'rating';
  limit?: number;
}
