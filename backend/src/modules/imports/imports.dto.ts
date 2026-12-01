import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ImportDryRunDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  fileName!: string;

  @IsIn(['csv', 'json'])
  fileType!: 'csv' | 'json';

  @IsString()
  @IsNotEmpty()
  @MaxLength(2_000_000)
  content!: string;
}
