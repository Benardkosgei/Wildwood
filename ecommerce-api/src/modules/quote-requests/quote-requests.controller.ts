import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CreateQuoteRequestDto } from './dto/create-quote-request.dto.js';
import { QuoteRequestsService } from './quote-requests.service.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('quote-requests')
@UseGuards(ThrottlerGuard)
export class QuoteRequestsController {
  constructor(private readonly quoteRequestsService: QuoteRequestsService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(@Body() dto: CreateQuoteRequestDto) {
    return this.quoteRequestsService.create(dto);
  }

  @Get()
  @UseGuards(AdminGuard)
  findAll() {
    return this.quoteRequestsService.findAll();
  }
}
