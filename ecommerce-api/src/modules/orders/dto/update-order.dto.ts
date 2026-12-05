import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const orderStatuses = [
  'PENDING_PAYMENT',
  'PAYMENT_CONFIRMED',
  'PROCESSING',
  'READY_FOR_DISPATCH',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'RETURN_REQUESTED',
  'RETURNED',
  'REFUNDED',
] as const;

export type OrderStatusValue = (typeof orderStatuses)[number];

export class UpdateOrderDto {
  @IsIn(orderStatuses)
  status: OrderStatusValue;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
