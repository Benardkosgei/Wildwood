import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const paymentMethods = ['MPESA', 'CARD', 'PAY_ON_DELIVERY'] as const;
export type PaymentMethodValue = (typeof paymentMethods)[number];

export class CheckoutShippingAddressDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  recipient: string;

  @IsString()
  @MinLength(7)
  @MaxLength(30)
  phone: string;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  line1: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  line2?: string;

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
  estate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;
}

export class CheckoutPaymentAllocationDto {
  @IsIn(paymentMethods)
  method: PaymentMethodValue;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  mpesaPhone?: string;
}

export class CreateCheckoutDto {
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  guestKey: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  customerEmail?: string;

  @ValidateNested()
  @Type(() => CheckoutShippingAddressDto)
  shippingAddress: CheckoutShippingAddressDto;

  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => CheckoutPaymentAllocationDto)
  payments: CheckoutPaymentAllocationDto[];
}

export class RetryPaymentDto {
  @IsString()
  @MinLength(8)
  orderToken: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  mpesaPhone?: string;
}

export class SimulatePaymentDto {
  @IsString()
  @MinLength(8)
  orderToken: string;

  @IsIn(['SUCCESSFUL', 'FAILED'])
  outcome: 'SUCCESSFUL' | 'FAILED';
}
