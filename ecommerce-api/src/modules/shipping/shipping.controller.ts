import {
  Body,
  Controller,
  Get,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ShippingService } from './shipping.service.js';
import { UpdateShippingConfigDto } from './dto/shipping-zone.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('shipping')
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get('config')
  @UseGuards(AdminGuard)
  getConfig() {
    return this.shippingService.getShippingConfig();
  }

  @Patch('config')
  @UseGuards(AdminGuard)
  updateConfig(@Body() dto: UpdateShippingConfigDto) {
    return this.shippingService.updateShippingConfig(dto);
  }

  @Get('calculate')
  calculate(
    @Query('county') county: string,
    @Query('subtotal') subtotal: string,
  ) {
    return this.shippingService.calculateFee(county ?? '', Number(subtotal) || 0);
  }
}
