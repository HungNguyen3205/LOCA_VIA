import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsISO8601, IsObject, IsOptional, IsString,
  IsUUID, MaxLength, MinLength, ValidateNested,
} from 'class-validator';
import { discoveryGroups, sourcePlatforms, type DiscoveryGroup, type PermissionDecision, type SourcePlatform } from '@locavia/shared';

const decisions = ['unknown', 'allowed', 'restricted'];

export class RightsDto {
  @IsIn(decisions) reference!: PermissionDecision;
  @IsIn(decisions) storage!: PermissionDecision;
  @IsIn(decisions) ai!: PermissionDecision;
  @IsIn(decisions) publication!: PermissionDecision;
  @IsOptional() @IsString() @MaxLength(1000) basis?: string;
  @IsOptional() @IsISO8601({ strict: true }) @MaxLength(40) retentionUntil?: string;
}

export class EvidenceDto {
  @IsOptional() @IsString() @MaxLength(600) regionalCuisine?: string;
  @IsOptional() @IsString() @MaxLength(600) localOwnership?: string;
  @IsOptional() @IsString() @MaxLength(600) communityRelevance?: string;
  @IsOptional() @IsString() @MaxLength(600) foodTradition?: string;
  @IsOptional() @IsString() @MaxLength(600) affordability?: string;
  @IsOptional() @IsString() @MaxLength(600) longstanding?: string;
}

class CollectionDto {
  @IsObject() @ValidateNested() @Type(() => RightsDto) rights!: RightsDto;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsUUID('4', { each: true }) keywordIds?: string[];
}

export class ManualSourceDto extends CollectionDto {
  @IsOptional() @IsIn(sourcePlatforms) platform?: SourcePlatform;
  @IsOptional() @IsString() @MaxLength(2048) url?: string;
  @IsOptional() @IsBoolean() rss?: boolean;
  @IsOptional() @IsString() @MaxLength(250) title?: string;
  @IsOptional() @IsString() @MaxLength(20000) rawText?: string;
  @IsOptional() @IsString() @MaxLength(20000) transcript?: string;
  @IsOptional() @IsString() @MaxLength(4000) notes?: string;
  @IsOptional() @IsString() @MaxLength(300) pageReference?: string;
  @IsOptional() @IsString() @MaxLength(1000) priceNotes?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) placeNames?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(120, { each: true }) dishes?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(80, { each: true }) hashtags?: string[];
  @IsOptional() @IsISO8601({ strict: true }) @MaxLength(40) publishedAt?: string;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => EvidenceDto) evidence?: EvidenceDto;
}

export class PreviewDto extends CollectionDto {
  @IsString() @MinLength(1) @MaxLength(62000) urls!: string;
  @IsOptional() @IsBoolean() rss?: boolean;
  @IsOptional() @IsBoolean() automatic?: boolean;
}

export class ConfirmDto extends PreviewDto {
  @IsString() @MinLength(64) @MaxLength(64) token!: string;
}

export class KeywordDto {
  @IsString() @MinLength(2) @MaxLength(160) text!: string;
  @IsIn(discoveryGroups) group!: DiscoveryGroup;
  @IsOptional() @IsString() @MaxLength(100) area?: string;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
