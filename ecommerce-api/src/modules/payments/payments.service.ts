import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export const paymentStatuses = [
  'INITIATED',
  'PENDING',
  'PROCESSING',
  'SUCCESSFUL',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
  'REFUND_PENDING',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;

export type PaymentStatusValue = (typeof paymentStatuses)[number];

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query?: string, status?: string, channel?: string, take?: number, skip?: number) {
    if (status && !paymentStatuses.includes(status as PaymentStatusValue)) {
      throw new BadRequestException('Invalid payment status filter');
    }
    const term = query?.trim();
    const limitedTake = Math.min(take ?? 50, 200);
    const resolvedSkip = skip ?? 0;
    return this.prisma.payment.findMany({
      where: {
        ...(status ? { status: status as PaymentStatusValue } : {}),
        ...(channel ? { channel } : {}),
        ...(term
          ? {
              OR: [
                { reference: { contains: term, mode: 'insensitive' } },
                { providerReference: { contains: term, mode: 'insensitive' } },
                {
                  order: {
                    is: { orderNumber: { contains: term, mode: 'insensitive' } },
                  },
                },
              ],
            }
          : {}),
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
      take: limitedTake,
      skip: resolvedSkip,
    });
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            currency: true,
            subtotal: true,
            discountTotal: true,
            shippingTotal: true,
            taxTotal: true,
            payableTotal: true,
            createdAt: true,
            customer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                user: { select: { email: true, phone: true } },
              },
            },
            items: {
              select: {
                id: true,
                name: true,
                sku: true,
                quantity: true,
                unitPrice: true,
                total: true,
              },
            },
            addresses: {
              select: {
                id: true,
                type: true,
                recipient: true,
                phone: true,
                line1: true,
                line2: true,
                county: true,
                town: true,
                estate: true,
                postalCode: true,
              },
            },
          },
        },
        attempts: {
          select: { id: true, channel: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
        webhooks: {
          select: {
            id: true,
            eventKey: true,
            signatureValid: true,
            processedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        refunds: {
          select: {
            id: true,
            amount: true,
            currency: true,
            status: true,
            reason: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }
}
