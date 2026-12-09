import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateCartDto {
  @IsString()
  productId: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsInt()
  @Min(1)
  quantity: number;

  /** UUID assigned by the browser. Enforced as a valid v4 UUID. */
  @IsUUID('4')
  guestKey: string;
}
