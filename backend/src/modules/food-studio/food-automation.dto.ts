import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength,
  Min, MinLength, ValidateNested } from 'class-validator';
import { campaignProviders, type CampaignProvider } from '@locavia/shared';
import { RightsDto } from '../collector/collector.dto';

class CampaignTargetDto {
  @IsString() @MinLength(8) @MaxLength(2048) url!: string;
  @IsIn(campaignProviders) platform!: CampaignProvider;
  @IsObject() @ValidateNested() @Type(() => RightsDto) rights!: RightsDto;
}
export class CampaignDto {
  @IsString() @MinLength(3) @MaxLength(120) name!: string;
  @IsString() @MinLength(2) @MaxLength(100) area!: string;
  @IsArray() @ArrayMaxSize(12) @ArrayUnique() @IsUUID('4',{ each:true }) keywordIds!: string[];
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(12) @ValidateNested({ each:true }) @Type(() => CampaignTargetDto)
  targets!: CampaignTargetDto[];
  @IsOptional() @IsInt() @Min(60) @Max(10080) intervalMinutes?: number | null;
  @IsOptional() @IsInt() @Min(0) revision?: number;
}
export class CampaignToggleDto {
  @IsInt() @Min(0) revision!: number;
  @IsBoolean() enabled!: boolean;
}
export class QueueCampaignDto {
  @IsUUID('4') requestId!: string;
  @IsIn(['collect','refresh']) kind!: 'collect'|'refresh';
}
export class QueueExtractionDto {
  @IsUUID('4') requestId!: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(12) @ArrayUnique() @IsUUID('4',{ each:true }) sourceIds!: string[];
}
export class RunQueueDto {
  @IsBoolean() confirmAi!: boolean;
}
export class RecheckDecisionDto {
  @IsIn(['verified','dismissed']) state!: 'verified'|'dismissed';
  @IsString() @MinLength(3) @MaxLength(600) note!: string;
}
