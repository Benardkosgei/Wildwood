import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { UpdateOrderDto, type OrderStatusValue } from './dto/update-order.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('orders')
@UseGuards(AdminGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(@Query('q') query?: string, @Query('status') status?: OrderStatusValue) {
    return this.ordersService.findAll(query, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateOrderDto: UpdateOrderDto) {
    return this.ordersService.update(id, updateOrderDto);
  }
}
