import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { UpdateOrderDto, type OrderStatusValue } from './dto/update-order.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('orders')
@UseGuards(AdminGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(
    @Query('q') query?: string,
    @Query('status') status?: OrderStatusValue,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.ordersService.findAll(
      query,
      status,
      take !== undefined ? parseInt(take, 10) : undefined,
      skip !== undefined ? parseInt(skip, 10) : undefined,
    );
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
