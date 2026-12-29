import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MEAL_CATEGORIES, relevanceDimensions, type MealCategory, type PriceBand, type RelevanceDimension } from '@locavia/shared';

/** GET /api/places?q=&dish=&price=&lat=&lng=&sort=&limit=&offset= */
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
  @IsIn(MEAL_CATEGORIES)
  mealCategory?: MealCategory;

  @IsOptional()
  @IsIn(['under30', '30to60', 'over60'])
  price?: PriceBand;

  @IsOptional() @IsString() @MaxLength(160)
  district?: string;

  @IsOptional() @IsIn(relevanceDimensions)
  characteristic?: RelevanceDimension;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100_000_000)
  minPriceVnd?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100_000_000)
  maxPriceVnd?: number;

  /** Vị trí người xem (chỉ dùng để tính khoảng cách trong truy vấn, không lưu – RULE-03) */
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.1) @Max(50)
  radiusKm?: number;

  @IsOptional()
  @IsIn(['relevance', 'distance', 'rating', 'local'])
  sort?: 'relevance' | 'distance' | 'rating' | 'local';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  offset?: number;
}

export class PlaceStatusDto {
  @IsIn(['APPROVED', 'HIDDEN', 'PENDING', 'REJECTED'])
  status!: 'APPROVED' | 'HIDDEN' | 'PENDING' | 'REJECTED';
}

export class CreateAdminMenuItemDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceVnd?: number;

  @IsOptional()
  @IsBoolean()
  isSignature?: boolean;

  @IsOptional()
  @IsIn(['main', 'side'])
  itemType?: 'main' | 'side';
}

export class CreateAdminPlaceDto {
  @IsString()
  @MaxLength(160)
  name!: string;

  @IsString()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  district?: string;

  @Type(() => Number)
  @IsLatitude()
  lat!: number;

  @Type(() => Number)
  @IsLongitude()
  lng!: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  dishType?: string;

  @IsOptional()
  @IsIn(MEAL_CATEGORIES)
  mealCategory?: MealCategory;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  signatureDish?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceMinVnd?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceMaxVnd?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  openingHoursText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isLocal?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminMenuItemDto)
  menuItems?: CreateAdminMenuItemDto[];
}

export class CreateDishIconDto {
  @IsString()
  @MaxLength(40)
  key!: string;

  @IsString()
  @MaxLength(60)
  nameVi!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  nameEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  emoji?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  soft?: string;
}

export class ConfirmImportPlacesDto {
  @IsString()
  @MaxLength(200)
  fileName!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  totalRows?: number;

  @IsArray()
  @ArrayMaxSize(300)
  @ValidateNested({ each: true })
  @Type(() => CreateAdminPlaceDto)
  items!: CreateAdminPlaceDto[];
}
