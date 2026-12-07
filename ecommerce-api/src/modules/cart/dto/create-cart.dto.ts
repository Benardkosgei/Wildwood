import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateCartDto {
  @IsString()
  productId: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsInt()
  @Min(1)
  quantity: number;

  /** UUID assigned by the browser. Required — the service will reject requests without it. */
  @IsString()
  @MaxLength(128)
  guestKey: string;
}
