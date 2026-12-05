import { IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateInventoryDto {
  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  warehouse?: string;

  @IsInt()
  @Min(0)
  quantity: number;

  @IsString()
  @MinLength(2)
  @MaxLength(250)
  reason: string;
}
