import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CartService } from './cart.service.js';
import { CreateCartDto } from './dto/create-cart.dto.js';
import { UpdateCartDto } from './dto/update-cart.dto.js';

/** Cart reads: generous limit — badges refresh on every navigation */
const READ_THROTTLE = { default: { ttl: 60_000, limit: 120 } };
/** Cart writes: tighter limit to prevent flooding */
const WRITE_THROTTLE = { default: { ttl: 60_000, limit: 30 } };

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Throttle(WRITE_THROTTLE)
  @Post()
  create(@Body() createCartDto: CreateCartDto) {
    return this.cartService.create(createCartDto);
  }

  @Throttle(READ_THROTTLE)
  @Get()
  findAll(@Query('guestKey') guestKey?: string) {
    if (guestKey) return this.cartService.findByGuestKey(guestKey);
    return [];
  }

  @Throttle(READ_THROTTLE)
  @Get(':id')
  findOne(@Param('id') id: string, @Query('guestKey') guestKey: string) {
    return this.cartService.findOne(id, guestKey);
  }

  @Throttle(WRITE_THROTTLE)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Query('guestKey') guestKey: string,
    @Body() updateCartDto: UpdateCartDto,
  ) {
    return this.cartService.update(id, guestKey, updateCartDto);
  }

  @Throttle(WRITE_THROTTLE)
  @Delete(':id')
  remove(@Param('id') id: string, @Query('guestKey') guestKey: string) {
    return this.cartService.remove(id, guestKey);
  }
}
