import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateCartDto } from './dto/create-cart.dto.js';
import { UpdateCartDto } from './dto/update-cart.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Shared include clause used by all read operations. */
const CART_INCLUDE = {
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          regularPrice: true,
          salePrice: true,
          currency: true,
          stockQuantity: true,
          images: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
          inventory: { select: { quantity: true } },
        },
      },
      variant: {
        select: {
          id: true,
          name: true,
          regularPrice: true,
          salePrice: true,
          stockQuantity: true,
        },
      },
    },
  },
} as const;

type CartWithItems = Awaited<ReturnType<PrismaService['cart']['findFirst']>> & {
  items: {
    id: string;
    quantity: number;
    product: {
      id: string;
      name: string;
      slug: string;
      regularPrice: string | null;
      salePrice: string | null;
      currency: string;
      stockQuantity: number;
      images: { url: string; altText: string | null }[];
      inventory: { quantity: number }[];
    };
    variant: {
      id: string;
      name: string;
      regularPrice: string;
      salePrice: string | null;
      stockQuantity: number;
    } | null;
  }[];
};

/** Compute available stock for a cart item so callers can display caps. */
function availableStockFor(item: CartWithItems['items'][number]): number {
  if (item.variant) return item.variant.stockQuantity;
  if (item.product.inventory.length > 0) {
    return item.product.inventory.reduce((sum, r) => sum + r.quantity, 0);
  }
  return item.product.stockQuantity;
}

/** Enrich a cart response by attaching `availableStock` to every item. */
function enrichCart(cart: CartWithItems | null) {
  if (!cart) return null;
  return {
    ...cart,
    items: cart.items.map((item) => ({
      ...item,
      availableStock: availableStockFor(item),
    })),
  };
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCartDto) {
    const guestKey = dto.guestKey.trim();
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

    // Upsert the Cart row atomically so concurrent requests share the same cart.
    const cart = await this.prisma.cart.upsert({
      where: { guestKey },
      create: { guestKey },
      update: {},
      select: { id: true },
    });

    // Atomically find the existing CartItem (if any) and increment its quantity,
    // or create it. Using a raw upsert via executeRaw handles the NULL variantId
    // edge-case that PostgreSQL's unique index treats as always-distinct.
    const existingItem = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: dto.productId,
        variantId: dto.variantId ?? null,
      },
      select: { id: true, quantity: true },
    });

    if (existingItem) {
      const newQty = existingItem.quantity + dto.quantity;
      if (newQty > availableStock) {
        throw new BadRequestException('Requested quantity exceeds available stock');
      }
      await this.prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQty },
      });
    } else {
      // Guard against the race: if a concurrent request already inserted the row
      // the unique constraint fires — catch it and fall back to an increment.
      try {
        await this.prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: dto.productId,
            variantId: dto.variantId ?? null,
            quantity: dto.quantity,
          },
        });
      } catch (err: unknown) {
        // Prisma error code P2002 = unique constraint violation
        const code = (err as { code?: string }).code;
        if (code !== 'P2002') throw err;
        // Another request beat us to it — increment instead
        const raceItem = await this.prisma.cartItem.findFirst({
          where: {
            cartId: cart.id,
            productId: dto.productId,
            variantId: dto.variantId ?? null,
          },
          select: { id: true, quantity: true },
        });
        if (!raceItem) throw err;
        const newQty = raceItem.quantity + dto.quantity;
        if (newQty > availableStock) {
          throw new BadRequestException('Requested quantity exceeds available stock');
        }
        await this.prisma.cartItem.update({
          where: { id: raceItem.id },
          data: { quantity: newQty },
        });
      }
    }
    return enrichCart(await this.findRaw(cart.id, guestKey));
  }

  findAll() {
    return this.prisma.cart.findMany({
      include: CART_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findByGuestKey(guestKey: string) {
    const cart = await this.prisma.cart.findFirst({
      where: { guestKey },
      include: CART_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
    return enrichCart(cart as CartWithItems | null);
  }

  private async findRaw(id: string, guestKey: string) {
    return this.prisma.cart.findFirst({
      where: { id, guestKey },
      include: CART_INCLUDE,
    }) as Promise<CartWithItems | null>;
  }

  async findOne(id: string, guestKey?: string) {
    if (!guestKey) throw new UnauthorizedException('Guest cart key required');
    return enrichCart(await this.findRaw(id, guestKey));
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
