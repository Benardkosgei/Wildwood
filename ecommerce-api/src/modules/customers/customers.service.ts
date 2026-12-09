import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';

const administrativeRoleNames = ['SUPER_ADMIN', 'ADMIN', 'STORE_MANAGER'];

function customerScope() {
  return {
    user: {
      is: {
        roles: {
          none: { role: { name: { in: administrativeRoleNames } } },
        },
      },
    },
  };
}

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query?: string, take?: number, skip?: number) {
    const term = query?.trim();
    const limitedTake = Math.min(take ?? 50, 200);
    const resolvedSkip = skip ?? 0;
    return this.prisma.customerProfile.findMany({
      where: {
        ...customerScope(),
        ...(term
          ? {
            OR: [
              { firstName: { contains: term, mode: 'insensitive' } },
              { lastName: { contains: term, mode: 'insensitive' } },
              { user: { is: { email: { contains: term, mode: 'insensitive' } } } },
              { user: { is: { phone: { contains: term, mode: 'insensitive' } } } },
            ],
          }
          : {}),
      },
      include: {
        user: {
          select: {
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            deletedAt: true,
          },
        },
        _count: { select: { orders: true } },
      },
      orderBy: { user: { createdAt: 'desc' } },
      take: limitedTake,
      skip: resolvedSkip,
    });
  }

  async findOne(id: string) {
    const customer = await this.prisma.customerProfile.findFirst({
      where: { id, ...customerScope() },
      include: {
        user: {
          select: {
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            deletedAt: true,
          },
        },
        addresses: { orderBy: [{ isDefault: 'desc' }, { type: 'asc' }] },
        orders: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            payableTotal: true,
            currency: true,
            createdAt: true,
            _count: { select: { items: true } },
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
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto) {
    if (!Object.keys(dto).length) {
      throw new BadRequestException('Provide at least one customer field to update');
    }
    const profile = await this.prisma.customerProfile.findFirst({
      where: { id, ...customerScope() },
      select: { id: true, userId: true },
    });
    if (!profile) throw new NotFoundException('Customer not found');

    try {
      await this.prisma.$transaction(async (transaction) => {
        const profileData = {
          ...(dto.firstName !== undefined
            ? { firstName: dto.firstName === null ? null : dto.firstName.trim() || null }
            : {}),
          ...(dto.lastName !== undefined
            ? { lastName: dto.lastName === null ? null : dto.lastName.trim() || null }
            : {}),
        };
        if (Object.keys(profileData).length) {
          await transaction.customerProfile.update({ where: { id }, data: profileData });
        }

        const userData = {
          ...(dto.phone !== undefined
            ? { phone: dto.phone === null ? null : dto.phone.trim() || null }
            : {}),
          ...(dto.status
            ? {
                status: dto.status,
                deletedAt: dto.status === 'INACTIVE' ? new Date() : null,
              }
            : {}),
        };
        if (Object.keys(userData).length) {
          await transaction.user.update({ where: { id: profile.userId }, data: userData });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That phone number is already assigned to another account');
      }
      throw error;
    }

    return this.findOne(id);
  }

  async deactivate(id: string) {
    const profile = await this.prisma.customerProfile.findFirst({
      where: { id, ...customerScope() },
      select: { userId: true },
    });
    if (!profile) throw new NotFoundException('Customer not found');

    await this.prisma.user.update({
      where: { id: profile.userId },
      data: { status: 'INACTIVE', deletedAt: new Date() },
    });
    return { message: 'Customer account deactivated' };
  }
}
