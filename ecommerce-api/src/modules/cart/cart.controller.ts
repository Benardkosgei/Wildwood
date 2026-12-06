import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { CartService } from './cart.service.js';
import { CreateCartDto } from './dto/create-cart.dto.js';
import { UpdateCartDto } from './dto/update-cart.dto.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  create(@Body() createCartDto: CreateCartDto) {
    return this.cartService.create(createCartDto);
  }

  @Get()
  findAll(@Query('guestKey') guestKey?: string) {
    if (guestKey) return this.cartService.findByGuestKey(guestKey);
    return [];
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Query('guestKey') guestKey: string) {
    return this.cartService.findOne(id, guestKey);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Query('guestKey') guestKey: string,
    @Body() updateCartDto: UpdateCartDto,
  ) {
    return this.cartService.update(id, guestKey, updateCartDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Query('guestKey') guestKey: string) {
    return this.cartService.remove(id, guestKey);
  }
}
