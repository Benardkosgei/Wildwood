import { PartialType } from '@nestjs/swagger';
import { AddressType } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCustomerAddressDto {
  @IsEnum(AddressType)
  type: AddressType;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  recipient: string;

  @IsString()
  @MinLength(7)
  @MaxLength(30)
  phone: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  line1: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  line2?: string | null;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  county: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  town: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  estate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateCustomerAddressDto extends PartialType(CreateCustomerAddressDto) {}

export class CreateSavedItemDto {
  @IsString()
  productId: string;
}

export class CustomerSupportDto {
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  subject: string;

  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message: string;
}

export class UpdateSupportTicketDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  response?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  status?: string;
}
