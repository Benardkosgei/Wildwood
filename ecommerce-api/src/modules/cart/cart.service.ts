import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateCartDto } from './dto/create-cart.dto.js';
import { UpdateCartDto } from './dto/update-cart.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCartDto) {
    if (!dto.guestKey?.trim()) throw new BadRequestException('Guest cart key required');
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, status: 'ACTIVE', deletedAt: null },
      select: {
        regularPrice: true,
        stockQuantity: true,
        inventory: { select: { quantity: true } },
        variants: {
          where: dto.variantId ? { id: dto.variantId } : undefined,
          select: { id: true, stockQuantity: true, regularPrice: true },
        },
      },
    });
    if (!product) throw new NotFoundException('Product is not available');
    if (product.regularPrice === null) {
      throw new BadRequestException('This product is available by quote only');
    }
    const variant = dto.variantId ? product.variants[0] : null;
    if (dto.variantId && !variant) throw new NotFoundException('Product variant not found');
    const availableStock = variant
      ? variant.stockQuantity
      : product.inventory.length
        ? product.inventory.reduce((total, record) => total + record.quantity, 0)
        : product.stockQuantity;
    if (availableStock < dto.quantity) {
      throw new BadRequestException('Requested quantity exceeds available stock');
    }

    let cart = await this.prisma.cart.findFirst({
      where: { guestKey: dto.guestKey.trim() },
      include: { items: true },
    });
    if (!cart) {
      cart = await this.prisma.cart.create({
        data: { guestKey: dto.guestKey },
        include: { items: true },
      });
    }
    const existing = cart.items.find(
      (item) => item.productId === dto.productId && item.variantId === dto.variantId,
    );
    if (existing) {
      if (existing.quantity + dto.quantity > availableStock) {
        throw new BadRequestException('Requested quantity exceeds available stock');
      }
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + dto.quantity },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: dto.productId,
          variantId: dto.variantId,
          quantity: dto.quantity,
        },
      });
    }
    return this.findOne(cart.id, dto.guestKey);
  }

  findAll() {
    return this.prisma.cart.findMany({
      include: { items: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } }, variant: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  findByGuestKey(guestKey: string) {
    return this.prisma.cart.findFirst({
      where: { guestKey },
      include: { items: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } }, variant: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  findOne(id: string, guestKey?: string) {
    if (!guestKey) throw new UnauthorizedException('Guest cart key required');
    return this.prisma.cart.findFirst({
      where: { id, guestKey },
      include: { items: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } }, variant: true } } },
    });
  }

  async update(id: string, guestKey: string, dto: UpdateCartDto) {
    if (!guestKey) throw new UnauthorizedException('Guest cart key required');
    const item = await this.prisma.cartItem.findFirst({
      where: { id, cart: { guestKey } },
      include: { product: { include: { inventory: true } }, variant: true },
    });
    if (!item) throw new NotFoundException('Cart item not found');
    const quantity = dto.quantity ?? item.quantity;
    const availableStock = item.variant
      ? item.variant.stockQuantity
      : item.product.inventory.length
        ? item.product.inventory.reduce((total, record) => total + record.quantity, 0)
        : item.product.stockQuantity;
    if (quantity > availableStock) {
      throw new BadRequestException('Requested quantity exceeds available stock');
    }
    return this.prisma.cartItem.update({
      where: { id },
      data: { quantity },
    });
  }

  async remove(id: string, guestKey: string) {
    if (!guestKey) throw new UnauthorizedException('Guest cart key required');
    const item = await this.prisma.cartItem.findFirst({
      where: { id, cart: { guestKey } },
    });
    if (!item) throw new NotFoundException('Cart item not found');
    return this.prisma.cartItem.delete({ where: { id } });
  }
}
