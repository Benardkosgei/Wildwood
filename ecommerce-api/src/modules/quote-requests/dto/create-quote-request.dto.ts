import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateQuoteRequestDto {
  @IsUUID()
  productId: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  customerName: string;

  @IsEmail()
  @MaxLength(254)
  customerEmail: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  customerPhone?: string;

  @IsInt()
  @Min(1)
  @Max(10000)
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}

export class UpdateQuoteRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  status?: 'PENDING' | 'REPLIED' | 'CLOSED';

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  adminNote?: string;
}
