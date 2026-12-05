import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('payments')
@UseGuards(AdminGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  findAll(
    @Query('q') query?: string,
    @Query('status') status?: string,
    @Query('channel') channel?: string,
  ) {
    return this.paymentsService.findAll(query, status, channel);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }
}
