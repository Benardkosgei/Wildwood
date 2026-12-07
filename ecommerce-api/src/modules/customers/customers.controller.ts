import { Body, Controller, Delete, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('customers')
@UseGuards(AdminGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  findAll(
    @Query('q') query?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.customersService.findAll(
      query,
      take !== undefined ? parseInt(take, 10) : undefined,
      skip !== undefined ? parseInt(skip, 10) : undefined,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCustomerDto: UpdateCustomerDto) {
    return this.customersService.update(id, updateCustomerDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.customersService.deactivate(id);
  }
}
