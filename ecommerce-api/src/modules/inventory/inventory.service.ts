import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateInventoryDto } from './dto/create-inventory.dto.js';
import { UpdateInventoryDto } from './dto/update-inventory.dto.js';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateInventoryDto, actorUserId: string) {
    if (Boolean(dto.productId) === Boolean(dto.variantId)) {
      throw new BadRequestException('Select either a product or a product variant');
    }
    if (!dto.reason?.trim()) throw new BadRequestException('A reason is required for initial stock');
    const warehouse = this.normalizeWarehouse(dto.warehouse ?? 'MAIN');

    try {
      return await this.prisma.$transaction(async (transaction) => {
        if (dto.productId) {
          const product = await transaction.product.findFirst({
            where: { id: dto.productId, deletedAt: null },
            select: { id: true },
          });
          if (!product) throw new NotFoundException('Product not found');
        } else if (dto.variantId) {
          const variant = await transaction.productVariant.findUnique({
            where: { id: dto.variantId },
            select: { id: true, product: { select: { deletedAt: true } } },
          });
          if (!variant || variant.product.deletedAt) {
            throw new NotFoundException('Product variant not found');
          }
        }

        const inventory = await transaction.inventory.create({
          data: {
            productId: dto.productId || null,
            variantId: dto.variantId || null,
            warehouse,
            quantity: dto.quantity,
            ...(dto.quantity > 0
              ? {
                  movements: {
                    create: {
                      quantityDelta: dto.quantity,
                      reason: dto.reason.trim(),
                      actorUserId,
                    },
                  },
                }
              : {}),
          },
          include: this.inventoryDetailsInclude(),
        });
        await this.syncRelatedStock(transaction, inventory);
        return inventory;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An inventory record already exists for this product and warehouse');
      }
      throw error;
    }
  }

  findAll() {
    return this.prisma.inventory.findMany({
      include: this.inventoryListInclude(),
      orderBy: [{ warehouse: 'asc' }, { product: { name: 'asc' } }],
    });
  }

  findProductOptions() {
    return this.prisma.product.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        name: true,
        sku: true,
        variants: {
          select: { id: true, name: true, sku: true },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const inventory = await this.prisma.inventory.findUnique({
      where: { id },
      include: {
        ...this.inventoryDetailsInclude(),
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!inventory) throw new NotFoundException('Inventory record not found');
    return inventory;
  }

  async update(id: string, dto: UpdateInventoryDto, actorUserId: string) {
    if (dto.quantityDelta === undefined && dto.warehouse === undefined) {
      throw new BadRequestException('Provide a stock adjustment or a warehouse name');
    }
    if (dto.quantityDelta !== undefined && !Number.isInteger(dto.quantityDelta)) {
      throw new BadRequestException('Stock adjustment must be a whole number');
    }
    if (dto.quantityDelta === 0) {
      throw new BadRequestException('Stock adjustment must not be zero');
    }
    if (dto.quantityDelta !== undefined && !dto.reason?.trim()) {
      throw new BadRequestException('A reason is required for stock adjustments');
    }

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const current = await transaction.inventory.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Inventory record not found');

        const nextWarehouse = dto.warehouse === undefined
          ? current.warehouse
          : this.normalizeWarehouse(dto.warehouse);
        if (dto.quantityDelta !== undefined) {
          const result = await transaction.inventory.updateMany({
            where: {
              id,
              ...(dto.quantityDelta < 0 ? { quantity: { gte: -dto.quantityDelta } } : {}),
            },
            data: {
              ...(nextWarehouse !== current.warehouse ? { warehouse: nextWarehouse } : {}),
              quantity: { increment: dto.quantityDelta },
            },
          });
          if (!result.count) {
            throw new BadRequestException('Stock adjustment would make inventory negative');
          }
          await transaction.stockMovement.create({
            data: {
              inventoryId: id,
              quantityDelta: dto.quantityDelta,
              reason: dto.reason!.trim(),
              actorUserId,
            },
          });
        } else if (nextWarehouse !== current.warehouse) {
          await transaction.inventory.update({
            where: { id },
            data: { warehouse: nextWarehouse },
          });
        } else {
          throw new BadRequestException('No inventory changes were provided');
        }

        const inventory = await transaction.inventory.findUniqueOrThrow({
          where: { id },
          include: this.inventoryDetailsInclude(),
        });
        await this.syncRelatedStock(transaction, inventory);
        return inventory;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An inventory record already exists for this product and warehouse');
      }
      throw error;
    }
  }

  async remove(id: string) {
    return this.prisma.$transaction(async (transaction) => {
      const inventory = await transaction.inventory.findUnique({
        where: { id },
        include: { _count: { select: { movements: true } } },
      });
      if (!inventory) throw new NotFoundException('Inventory record not found');
      if (inventory.quantity !== 0 || inventory._count.movements > 0) {
        throw new ConflictException('Inventory records with stock history cannot be deleted; adjust stock to zero instead');
      }

      await transaction.inventory.delete({ where: { id } });
      await this.syncRelatedStock(transaction, inventory);
      return { message: 'Empty inventory record removed' };
    });
  }

  private normalizeWarehouse(warehouse: string) {
    if (typeof warehouse !== 'string') throw new BadRequestException('Warehouse name is required');
    const normalized = warehouse.trim();
    if (!normalized) throw new BadRequestException('Warehouse name is required');
    return normalized;
  }

  private inventoryListInclude() {
    return {
      product: {
        select: { id: true, name: true, sku: true, stockQuantity: true, stockThreshold: true },
      },
      variant: {
        select: {
          id: true,
          name: true,
          sku: true,
          stockQuantity: true,
          product: {
            select: { id: true, name: true, sku: true, status: true, stockThreshold: true },
          },
        },
      },
      _count: { select: { movements: true } },
    };
  }

  private inventoryDetailsInclude() {
    return {
      product: {
        select: { id: true, name: true, sku: true, stockQuantity: true, stockThreshold: true },
      },
      variant: {
        select: {
          id: true,
          name: true,
          sku: true,
          stockQuantity: true,
          product: {
            select: { id: true, name: true, sku: true, status: true, stockThreshold: true },
          },
        },
      },
      _count: { select: { movements: true } },
    };
  }

  private async syncRelatedStock(
    transaction: Prisma.TransactionClient,
    inventory: { productId: string | null; variantId: string | null },
  ) {
    if (inventory.variantId) {
      const variantInventory = await transaction.inventory.findUnique({
        where: { variantId: inventory.variantId },
        select: { quantity: true },
      });
      if (variantInventory) {
        await transaction.productVariant.update({
          where: { id: inventory.variantId },
          data: { stockQuantity: variantInventory.quantity },
        });
      }
    }
    if (inventory.productId) {
      const total = await transaction.inventory.aggregate({
        where: { productId: inventory.productId },
        _sum: { quantity: true },
      });
      await transaction.product.update({
        where: { id: inventory.productId },
        data: { stockQuantity: total._sum.quantity ?? 0 },
      });
    }
  }
}
