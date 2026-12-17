import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import type { DiscoverySettings, DiscoverySource, WebProvider } from './intake-policy';

export class TikTokBatchDto {
  @IsString() @MaxLength(42000) links!: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(250, { each: true }) titles?: string[];
  @IsString() @MinLength(3) @MaxLength(1000) basis!: string;
}
export class IntakeRetryDto {
  @IsOptional() @IsString() @MaxLength(4000) tiktokText?: string;
  @IsOptional() @IsBoolean() verifyTikTok?: boolean;
}
export class TikTokUploadDto {
  @IsIn(['true']) confirmed!: string;
}
class DiscoverySourceDto implements DiscoverySource {
  @IsString() @MaxLength(253) host!: string;
  @IsString() @MinLength(3) @MaxLength(1000) basis!: string;
  @IsBoolean() enabled!: boolean;
  @IsBoolean() cloud!: boolean;
  @IsArray() @ArrayMaxSize(4) @IsString({ each: true }) @MaxLength(2048, { each: true }) indexes!: string[];
}
export class DiscoverySettingsDto implements DiscoverySettings {
  @IsInt() @Min(0) revision!: number;
  @IsBoolean() enabled!: boolean;
  @IsInt() @Min(15) @Max(10080) intervalMinutes!: number;
  @IsInt() @Min(1) @Max(8) queries!: number;
  @IsInt() @Min(1) @Max(40) maxArticles!: number;
  @IsInt() @Min(1) @Max(4) concurrency!: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(40) @IsString({ each: true }) @MinLength(2, { each: true }) @MaxLength(100, { each: true }) dishes!: string[];
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @IsString({ each: true }) @MinLength(2, { each: true }) @MaxLength(100, { each: true }) areas!: string[];
  @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => DiscoverySourceDto) sources!: DiscoverySourceDto[];
  @IsIn(['local','gemini','auto']) provider!: WebProvider;
  @IsOptional() @IsString() @MaxLength(120) model?: string;
}
export class RunActionDto {
  @IsIn(['pause','resume','stop','close']) action!: 'pause' | 'resume' | 'stop' | 'close';
}
export class IntakeEditDto {
  @IsObject() draft!: Record<string, unknown>;
  @IsOptional() @IsISO8601() expectedEditedAt?: string | null;
}
export class CandidateActionDto {
  @IsIn(['review','reject']) action!: 'review' | 'reject';
}

