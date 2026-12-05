import { IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateInventoryDto {
  @IsOptional()
  @IsInt()
  quantityDelta?: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(250)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  warehouse?: string;
}
