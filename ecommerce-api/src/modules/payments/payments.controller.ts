import { Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { CheckoutService } from './checkout.service.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('payments')
@UseGuards(AdminGuard)
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly checkoutService: CheckoutService,
  ) {}

  @Get()
  findAll(
    @Query('q') query?: string,
    @Query('status') status?: string,
    @Query('channel') channel?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.paymentsService.findAll(
      query,
      status,
      channel,
      take !== undefined ? parseInt(take, 10) : undefined,
      skip !== undefined ? parseInt(skip, 10) : undefined,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }

  @Patch(':id/confirm-pod')
  confirmPayOnDelivery(@Param('id') id: string) {
    return this.checkoutService.confirmPayOnDelivery(id);
  }
}
