import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { InventoryService } from './inventory.service.js';
import { CreateInventoryDto } from './dto/create-inventory.dto.js';
import { UpdateInventoryDto } from './dto/update-inventory.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('inventory')
@UseGuards(AdminGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  create(
    @Req() request: { adminUserId: string },
    @Body() createInventoryDto: CreateInventoryDto,
  ) {
    return this.inventoryService.create(createInventoryDto, request.adminUserId);
  }

  @Get()
  findAll() {
    return this.inventoryService.findAll();
  }

  @Get('options')
  findProductOptions() {
    return this.inventoryService.findProductOptions();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.inventoryService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Req() request: { adminUserId: string },
    @Body() updateInventoryDto: UpdateInventoryDto,
  ) {
    return this.inventoryService.update(id, updateInventoryDto, request.adminUserId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.inventoryService.remove(id);
  }
}
