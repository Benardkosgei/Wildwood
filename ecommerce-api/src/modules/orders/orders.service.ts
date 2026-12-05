import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { orderStatuses, UpdateOrderDto, type OrderStatusValue } from './dto/update-order.dto.js';

const allowedTransitions: Record<OrderStatusValue, OrderStatusValue[]> = {
  PENDING_PAYMENT: ['PAYMENT_CONFIRMED', 'CANCELLED'],
  PAYMENT_CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['READY_FOR_DISPATCH', 'CANCELLED'],
  READY_FOR_DISPATCH: ['SHIPPED', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'RETURN_REQUESTED'],
  DELIVERED: ['RETURN_REQUESTED'],
  CANCELLED: ['REFUNDED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: ['REFUNDED'],
  REFUNDED: [],
};

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query?: string, status?: OrderStatusValue) {
    if (status && !orderStatuses.includes(status)) {
      throw new BadRequestException('Invalid order status filter');
    }
    return this.prisma.order.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(query?.trim()
          ? {
              orderNumber: { contains: query.trim(), mode: 'insensitive' as const },
            }
          : {}),
      },
      include: {
        customer: {
          select: {
            firstName: true,
            lastName: true,
            user: { select: { email: true, phone: true } },
          },
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            user: { select: { email: true, phone: true } },
          },
        },
        items: {
          include: {
            product: { select: { id: true, slug: true, name: true, sku: true } },
            variant: { select: { id: true, name: true, sku: true } },
          },
        },
        addresses: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        payments: {
          select: {
            id: true,
            reference: true,
            channel: true,
            amount: true,
            currency: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async update(id: string, dto: UpdateOrderDto) {
    const nextStatus = dto.status;
    if (!nextStatus) throw new BadRequestException('An order status is required');

    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.order.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!current) throw new NotFoundException('Order not found');
      if (!allowedTransitions[current.status].includes(nextStatus)) {
        throw new BadRequestException(
          `Order status cannot move from ${current.status} to ${nextStatus}`,
        );
      }

      const updated = await transaction.order.updateMany({
        where: { id, status: current.status },
        data: { status: nextStatus },
      });
      if (!updated.count) {
        throw new ConflictException('Order status changed before this update was applied');
      }

      await transaction.orderStatusHistory.create({
        data: { orderId: id, status: nextStatus, note: dto.note?.trim() || null },
      });

      return transaction.order.findUniqueOrThrow({
        where: { id },
        include: {
          customer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              user: { select: { email: true, phone: true } },
            },
          },
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });
    });
  }
}
