import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { orderStatuses, UpdateOrderDto, type OrderStatusValue } from './dto/update-order.dto.js';
import { EmailService } from '../../common/email.service.js';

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  findAll(query?: string, status?: OrderStatusValue, take?: number, skip?: number) {
    if (status && !orderStatuses.includes(status)) {
      throw new BadRequestException('Invalid order status filter');
    }
    const limitedTake = Math.min(take ?? 50, 200);
    const resolvedSkip = skip ?? 0;
    return this.prisma.order.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(query?.trim()
          ? {
              OR: [
                { orderNumber: { contains: query.trim(), mode: 'insensitive' as const } },
                {
                  customer: {
                    is: {
                      OR: [
                        { firstName: { contains: query.trim(), mode: 'insensitive' as const } },
                        { lastName: { contains: query.trim(), mode: 'insensitive' as const } },
                        { user: { is: { email: { contains: query.trim(), mode: 'insensitive' as const } } } },
                      ],
                    },
                  },
                },
                {
                  items: {
                    some: { name: { contains: query.trim(), mode: 'insensitive' as const } },
                  },
                },
              ],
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
        items: {
          take: 3,
          select: {
            id: true,
            name: true,
            quantity: true,
            product: {
              select: {
                images: {
                  take: 1,
                  orderBy: { sortOrder: 'asc' },
                  select: { url: true, altText: true },
                },
              },
            },
          },
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limitedTake,
      skip: resolvedSkip,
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

    const updatedOrder = await this.prisma.$transaction(async (transaction) => {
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

    const notifyStatuses: OrderStatusValue[] = ['DELIVERED', 'SHIPPED', 'PAYMENT_CONFIRMED'];
    if (notifyStatuses.includes(nextStatus)) {
      const customerEmail = updatedOrder.customer?.user?.email ?? null;
      if (customerEmail) {
        const statusLabel = nextStatus.replaceAll('_', ' ').toLowerCase();
        await this.emailService.sendMail({
          to: customerEmail,
          subject: `Wildwood order ${updatedOrder.orderNumber} - ${statusLabel}`,
          text: [
            `Hi ${updatedOrder.customer?.firstName ?? 'there'},`,
            ``,
            `Your order ${updatedOrder.orderNumber} has been updated.`,
            `New status: ${statusLabel}`,
            ``,
            `Thank you for shopping with Wildwood.`,
          ].join('\n'),
        });
      }
    }

    return updatedOrder;
  }
}
