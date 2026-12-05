import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateCartDto {
  @IsString()
  productId: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsString()
  guestKey?: string;
}
