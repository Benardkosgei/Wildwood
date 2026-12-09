import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  CreateQuoteRequestDto,
  UpdateQuoteRequestDto,
} from './dto/create-quote-request.dto.js';
import { QuoteRequestsService } from './quote-requests.service.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('quote-requests')
@UseGuards(ThrottlerGuard)
export class QuoteRequestsController {
  constructor(private readonly quoteRequestsService: QuoteRequestsService) {}

  /** Public: submit a quote request. Rate-limited to 5 per minute per IP. */
  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(@Body() dto: CreateQuoteRequestDto) {
    return this.quoteRequestsService.create(dto);
  }

  /** Admin: list all quote requests. */
  @Get()
  @UseGuards(AdminGuard)
  findAll() {
    return this.quoteRequestsService.findAll();
  }

  /** Admin: update status / add internal note. */
  @Patch(':id')
  @UseGuards(AdminGuard)
  update(@Param('id') id: string, @Body() dto: UpdateQuoteRequestDto) {
    return this.quoteRequestsService.update(id, dto);
  }

  /** Admin: delete a quote request. */
  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string) {
    return this.quoteRequestsService.remove(id);
  }
}
