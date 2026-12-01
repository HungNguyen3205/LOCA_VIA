import { IsLatitude, IsLongitude, IsNumber, IsString, Max, MaxLength, Min } from 'class-validator';

export class CheckInDto {
  @IsString()
  @MaxLength(64)
  placeId!: string;

  @IsLatitude()
  lat!: number;

  @IsLongitude()
  lng!: number;

  /** Độ chính xác do thiết bị trả về (mét) */
  @IsNumber()
  @Min(0)
  @Max(100_000)
  accuracy!: number;
}
