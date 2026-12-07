import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentsService } from './payments.service.js';

describe('PaymentsService', () => {
  let prisma: {
    payment: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
  };
  let service: PaymentsService;

  beforeEach(() => {
    prisma = {
      payment: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };
    service = new PaymentsService(prisma as unknown as PrismaService);
  });

  it('filters payments and selects only safe list metadata', async () => {
    await service.findAll('  PAY-123  ', 'SUCCESSFUL', 'MPESA');

    expect(prisma.payment.findMany).toHaveBeenCalledWith({
      where: {
        status: 'SUCCESSFUL',
        channel: 'MPESA',
        OR: [
          { reference: { contains: 'PAY-123', mode: 'insensitive' } },
          { providerReference: { contains: 'PAY-123', mode: 'insensitive' } },
          { order: { is: { orderNumber: { contains: 'PAY-123', mode: 'insensitive' } } } },
        ],
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            customer: {
              select: {
                firstName: true,
                lastName: true,
                user: { select: { email: true } },
              },
            },
          },
        },
        _count: { select: { attempts: true, webhooks: true, refunds: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      skip: 0,
    });
  });

  it('rejects unknown status filters', async () => {
    expect(() => service.findAll(undefined, 'UNKNOWN')).toThrow(BadRequestException);
    expect(prisma.payment.findMany).not.toHaveBeenCalled();
  });

  it('returns payment detail with payload fields excluded', async () => {
    const payment = { id: 'payment-1', reference: 'PAY-123' };
    prisma.payment.findUnique.mockResolvedValue(payment);

    await expect(service.findOne('payment-1')).resolves.toBe(payment);

    const query = prisma.payment.findUnique.mock.calls[0][0];
    expect(query.include).not.toHaveProperty('providerPayload');
    expect(query.include.attempts.select).not.toHaveProperty('payload');
    expect(query.include.webhooks.select).not.toHaveProperty('payload');
  });

  it('throws when a payment does not exist', async () => {
    await expect(service.findOne('missing-payment')).rejects.toBeInstanceOf(NotFoundException);
  });
});
