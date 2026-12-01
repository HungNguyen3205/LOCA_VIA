import { Type } from 'class-transformer';
import { IsIn, IsLatitude, IsLongitude, IsOptional, ValidateNested } from 'class-validator';
import type { RouteRequest, TravelMode } from '@locavia/shared';

class PointDto {
  @IsLatitude()
  lat!: number;

  @IsLongitude()
  lng!: number;
}

export class RouteRequestDto implements RouteRequest {
  @ValidateNested()
  @Type(() => PointDto)
  from!: PointDto;

  @ValidateNested()
  @Type(() => PointDto)
  to!: PointDto;

  @IsIn(['motorbike', 'car', 'walk'])
  mode!: TravelMode;

  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: 'vi' | 'en';
}
