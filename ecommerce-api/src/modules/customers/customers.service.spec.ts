import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CustomersService } from './customers.service.js';

describe('CustomersService', () => {
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
    customerProfile: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    user: { update: ReturnType<typeof vi.fn> };
  };
  let transaction: {
    customerProfile: { update: ReturnType<typeof vi.fn> };
    user: { update: ReturnType<typeof vi.fn> };
  };
  let service: CustomersService;

  beforeEach(() => {
    transaction = {
      customerProfile: { update: vi.fn().mockResolvedValue({}) },
      user: { update: vi.fn().mockResolvedValue({}) },
    };
    prisma = {
      $transaction: vi.fn((callback) => callback(transaction)),
      customerProfile: {
        findFirst: vi.fn()
          .mockResolvedValueOnce({ id: 'customer-1', userId: 'user-1' })
          .mockResolvedValue({ id: 'customer-1', firstName: 'Jamie' }),
        findMany: vi.fn().mockResolvedValue([]),
      },
      user: { update: vi.fn().mockResolvedValue({}) },
    };
    service = new CustomersService(prisma as unknown as PrismaService);
  });

  it('updates profile and account fields in one transaction', async () => {
    await service.update('customer-1', {
      firstName: ' Jamie ',
      phone: '+254700000000',
      status: 'ACTIVE',
    });

    expect(transaction.customerProfile.update).toHaveBeenCalledWith({
      where: { id: 'customer-1' },
      data: { firstName: 'Jamie' },
    });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { phone: '+254700000000', status: 'ACTIVE', deletedAt: null },
    });
  });

  it('excludes administrator accounts from customer listings', async () => {
    await service.findAll();

    expect(prisma.customerProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user: {
            is: {
              roles: {
                none: {
                  role: { name: { in: ['SUPER_ADMIN', 'ADMIN', 'STORE_MANAGER'] } },
                },
              },
            },
          },
        },
      }),
    );
  });

  it('deactivates an account without deleting the customer profile', async () => {
    prisma.customerProfile.findFirst.mockResolvedValueOnce({ userId: 'user-1' });

    await service.deactivate('customer-1');

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { status: 'INACTIVE', deletedAt: expect.any(Date) },
    });
  });
});
