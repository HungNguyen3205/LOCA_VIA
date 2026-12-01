import { ContentStatus } from '../enums';

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Giờ mở cửa theo thứ: {"mon": "06:00-21:00", ...}. Thiếu ngày = chưa có thông tin ngày đó */
export type OpeningHours = Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', string>>;

export interface PlaceSummary {
  id: string;
  name: string;
  nameEn?: string | null;
  address: string;
  location: GeoPoint;
  district?: string | null;
  dishType?: string | null;
  /** Key icon minh họa món ăn trên bản đồ, vd: "mi-quang", "ca-phe" */
  iconKey?: string | null;
  /** quan-an / ca-phe / xe-day – icon cửa hàng khi phóng gần */
  placeType?: string | null;
  /** Món đặc trưng (tên hiển thị). null = chưa có thông tin */
  signatureDish?: string | null;
  priceMinVnd?: number | null;
  priceMaxVnd?: number | null;
  /** null = chưa có thông tin (không tự tạo) */
  openingHours?: OpeningHours | null;
  /** Chỉ tính từ feedback đã duyệt (RULE-04). null = chưa có đánh giá */
  ratingAvg?: number | null;
  ratingCount?: number;
  /** Ảnh THẬT của quán (nhóm chụp / người dùng gửi đã duyệt – RULE-05). null = chưa có */
  coverPhoto?: string | null;
  /** Khoảng cách đường chim bay tới `near` (mét), chỉ có khi gửi `near` */
  distanceMeters?: number;
  /** Dữ liệu demo – chỉ có ở môi trường dev, luôn gắn nhãn trên giao diện */
  isDemo?: boolean;
  /** Ngày nhóm xác minh địa chỉ/toạ độ (YYYY-MM-DD). null = chưa xác minh */
  verifiedAt?: string | null;
}

export interface PlaceDetail extends PlaceSummary {
  description?: string | null;
  photos: string[];
  menu: { name: string; priceVnd?: number | null; isSignature?: boolean }[];
  /** Nguồn kiểm chứng (URL) */
  sources: string[];
  priceSource?: string | null;
  hoursSource?: string | null;
  status: ContentStatus;
}

/** Khoảng giá dùng chung cho bộ lọc (frontend + backend) */
export type PriceBand = 'under30' | '30to60' | 'over60';
export const PRICE_BANDS: Record<PriceBand, { min: number; max: number }> = {
  under30: { min: 0, max: 30_000 },
  '30to60': { min: 30_000, max: 60_000 },
  over60: { min: 60_000, max: Number.MAX_SAFE_INTEGER },
};

/** Hợp đồng tìm kiếm dùng chung giữa frontend, backend và module assistant */
export interface PlaceSearchQuery {
  q?: string;
  dish?: string;
  district?: string;
  price?: PriceBand;
  /** Dùng cho trợ lý AI: giá quán phải giao với [min, max] */
  minPriceVnd?: number;
  maxPriceVnd?: number;
  /** Chưa áp dụng (giờ mở cửa còn thiếu ở nhiều quán) – trợ lý AI phải nói rõ */
  openNow?: boolean;
  near?: GeoPoint;
  sort?: 'relevance' | 'distance' | 'rating';
  limit?: number;
}
