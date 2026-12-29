import { IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';
import { foodFields, foodSourceRelations, type FoodFact, type FoodFactValue, type FoodField, type FoodSourceRelation } from '@locavia/shared';

export class CreateFoodCaseDto {
  @IsUUID() sourceId!: string;
}

export class FoodRevisionDto {
  @IsInt() @Min(0) revision!: number;
  @IsString() @MinLength(3) @MaxLength(600) note!: string;
}

export class FoodLinkDto extends FoodRevisionDto {
  @IsUUID() sourceId!: string;
  @IsOptional() @IsUUID() observedCaseId?: string;
  @IsIn(foodSourceRelations) relation!: FoodSourceRelation;
}

export class FoodVerificationDto extends FoodRevisionDto {
  @IsIn(foodFields) field!: FoodField;
  @IsIn(['verified', 'disputed', 'unknown']) decision!: FoodFact['decision'];
  @ValidateIf((o: FoodVerificationDto) => o.decision === 'verified' || o.sourceId !== undefined)
  @IsUUID()
  sourceId?: string;
  // Validation of structured values is field-specific.
  @IsOptional() value?: FoodFactValue;
}

export class FoodPlaceMatchDto extends FoodRevisionDto {
  @IsUUID() placeId!: string;
  @IsIn(['attach', 'distinct']) decision!: 'attach' | 'distinct';
}

export class FoodReviewDto extends FoodRevisionDto {
  @IsIn(['approve', 'return', 'reject']) decision!: 'approve' | 'return' | 'reject';
}
