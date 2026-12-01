import { Type } from 'class-transformer';
import { IsIn, IsInt, IsLatitude, IsLongitude, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { PriceBand } from '@locavia/shared';

/** GET /api/places?q=&dish=&price=&lat=&lng=&sort=&limit= */
export class PlaceQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dish?: string;

  @IsOptional()
  @IsIn(['under30', '30to60', 'over60'])
  price?: PriceBand;

  /** Vị trí người xem (chỉ dùng để tính khoảng cách trong truy vấn, không lưu – RULE-03) */
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;

  @IsOptional()
  @IsIn(['relevance', 'distance', 'rating'])
  sort?: 'relevance' | 'distance' | 'rating';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class PlaceStatusDto {
  @IsIn(['APPROVED', 'HIDDEN', 'PENDING', 'REJECTED'])
  status!: 'APPROVED' | 'HIDDEN' | 'PENDING' | 'REJECTED';
}
