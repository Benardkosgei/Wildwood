import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InventoryService } from './inventory.service.js';

describe('InventoryService', () => {
  let prisma: { $transaction: ReturnType<typeof vi.fn> };
  let transaction: {
    inventory: {
      findUnique: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      aggregate: ReturnType<typeof vi.fn>;
    };
    stockMovement: { create: ReturnType<typeof vi.fn> };
    product: {
      update: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
  };
  let service: InventoryService;

  beforeEach(() => {
    transaction = {
      inventory: {
        findUnique: vi.fn()
          .mockResolvedValueOnce({ id: 'inventory-1', productId: 'product-1', variantId: null, quantity: 4, warehouse: 'MAIN' })
          .mockResolvedValue({ id: 'inventory-1', productId: 'product-1', variantId: null, quantity: 6, warehouse: 'MAIN' }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'inventory-1', productId: 'product-1', variantId: null, quantity: 6, warehouse: 'MAIN' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: 6 } }),
      },
      stockMovement: { create: vi.fn().mockResolvedValue({}) },
      product: {
        update: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn(),
      },
    };
    prisma = { $transaction: vi.fn((callback) => callback(transaction)) };
    service = new InventoryService(prisma as unknown as PrismaService);
  });

  it('records stock adjustments and synchronizes the product total', async () => {
    await service.update('inventory-1', { quantityDelta: 2, reason: 'Shipment received' }, 'admin-1');

    expect(transaction.inventory.updateMany).toHaveBeenCalledWith({
      where: { id: 'inventory-1' },
      data: { quantity: { increment: 2 } },
    });
    expect(transaction.stockMovement.create).toHaveBeenCalledWith({
      data: {
        inventoryId: 'inventory-1',
        quantityDelta: 2,
        reason: 'Shipment received',
        actorUserId: 'admin-1',
      },
    });
    expect(transaction.product.update).toHaveBeenCalledWith({
      where: { id: 'product-1' },
      data: { stockQuantity: 6 },
    });
  });

  it('rejects adjustments that would make stock negative', async () => {
    transaction.inventory.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.update('inventory-1', { quantityDelta: -5, reason: 'Stock correction' }, 'admin-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.stockMovement.create).not.toHaveBeenCalled();
  });
});
