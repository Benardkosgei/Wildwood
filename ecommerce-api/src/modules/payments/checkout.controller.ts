import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CheckoutService } from './checkout.service.js';
import { CreateCheckoutDto, RetryPaymentDto, SimulatePaymentDto } from './dto/checkout.dto.js';

@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly jwt: JwtService,
  ) {}

  @Get('methods')
  getMethods() {
    return this.checkoutService.getCheckoutMethods();
  }

  @Post()
  async create(
    @Body() dto: CreateCheckoutDto,
    @Req() request: { headers: { authorization?: string } },
  ) {
    const userId = await this.optionalUserId(request.headers.authorization);
    return this.checkoutService.createCheckout(dto, userId);
  }

  @Get('orders/:orderNumber')
  async getOrder(
    @Param('orderNumber') orderNumber: string,
    @Query('token') token: string | undefined,
    @Req() request: { headers: { authorization?: string } },
  ) {
    const userId = await this.optionalUserId(request.headers.authorization);
    return this.checkoutService.getOrderStatus(orderNumber, token, userId);
  }

  @Get('card/verify')
  async verifyCard(
    @Query('order') orderNumber: string,
    @Query('token') token: string | undefined,
    @Query('session_id') sessionId: string,
    @Req() request: { headers: { authorization?: string } },
  ) {
    const userId = await this.optionalUserId(request.headers.authorization);
    return this.checkoutService.verifyCardCheckout(orderNumber, token, sessionId, userId);
  }

  @Post('payments/:paymentId/retry')
  async retryPayment(
    @Param('paymentId') paymentId: string,
    @Body() dto: RetryPaymentDto,
    @Req() request: { headers: { authorization?: string } },
  ) {
    const userId = await this.optionalUserId(request.headers.authorization);
    return this.checkoutService.retryPayment(paymentId, dto, userId);
  }

  @Post('payments/:paymentId/simulate')
  async simulatePayment(
    @Param('paymentId') paymentId: string,
    @Body() dto: SimulatePaymentDto,
    @Req() request: { headers: { authorization?: string } },
  ) {
    const userId = await this.optionalUserId(request.headers.authorization);
    return this.checkoutService.simulatePayment(paymentId, dto, userId);
  }

  private async optionalUserId(authorization?: string): Promise<string | undefined> {
    const [scheme, token] = authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) return undefined;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string }>(token);
      return payload.sub || undefined;
    } catch {
      return undefined;
    }
  }
}
