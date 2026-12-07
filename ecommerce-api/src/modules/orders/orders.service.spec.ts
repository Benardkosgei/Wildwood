import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
    order: { findMany: ReturnType<typeof vi.fn> };
  };
  let transaction: {
    order: {
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    orderStatusHistory: { create: ReturnType<typeof vi.fn> };
  };
  let service: OrdersService;

  beforeEach(() => {
    transaction = {
      order: {
        findUnique: vi.fn().mockResolvedValue({ id: 'order-1', status: 'PROCESSING' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'order-1', status: 'READY_FOR_DISPATCH' }),
      },
      orderStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    };
    prisma = {
      $transaction: vi.fn((callback) => callback(transaction)),
      order: { findMany: vi.fn() },
    };
    service = new OrdersService(prisma as unknown as PrismaService, { sendMail: vi.fn() } as any);
  });

  it('records an allowed status transition and its note atomically', async () => {
    await service.update('order-1', { status: 'READY_FOR_DISPATCH', note: 'Packed and checked' });

    expect(transaction.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-1', status: 'PROCESSING' },
      data: { status: 'READY_FOR_DISPATCH' },
    });
    expect(transaction.orderStatusHistory.create).toHaveBeenCalledWith({
      data: { orderId: 'order-1', status: 'READY_FOR_DISPATCH', note: 'Packed and checked' },
    });
  });

  it('rejects invalid status transitions without updating the order', async () => {
    await expect(
      service.update('order-1', { status: 'DELIVERED' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.order.updateMany).not.toHaveBeenCalled();
  });
});
