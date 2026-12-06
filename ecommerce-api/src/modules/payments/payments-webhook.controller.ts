import { Body, Controller, Headers, HttpCode, HttpStatus, Post, Query, Req } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { CheckoutService } from './checkout.service.js';

@Controller('payments/webhooks')
export class PaymentsWebhookController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('mpesa')
  @HttpCode(HttpStatus.OK)
  mpesa(
    @Body() payload: Record<string, unknown>,
    @Query('secret') querySecret?: string,
    @Headers('x-mpesa-callback-secret') headerSecret?: string,
  ) {
    return this.checkoutService.handleMpesaWebhook(payload, headerSecret || querySecret);
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  stripe(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.checkoutService.handleStripeWebhook(request.rawBody, signature);
  }
}
