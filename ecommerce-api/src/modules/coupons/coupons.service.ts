import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateCouponDto } from './dto/create-coupon.dto.js';
import { UpdateCouponDto } from './dto/update-coupon.dto.js';

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  findAvailable() {
    const now = new Date();
    return this.prisma.coupon.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        description: true,
        discountType: true,
        discountValue: true,
        minimumTotal: true,
        startsAt: true,
        expiresAt: true,
      },
      orderBy: { expiresAt: 'asc' },
    });
  }

  findAll() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string) {
    const coupon = await this.prisma.coupon.findUnique({ where: { id } });
    if (!coupon) throw new NotFoundException('Coupon not found');
    return coupon;
  }

  create(dto: CreateCouponDto) {
    this.validateDiscount(dto.discountType, dto.discountValue);
    this.validateDates(dto.startsAt, dto.expiresAt);
    return this.prisma.coupon.create({
      data: {
        ...dto,
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        discountValue: new Prisma.Decimal(dto.discountValue),
        minimumTotal: dto.minimumTotal == null ? null : new Prisma.Decimal(dto.minimumTotal),
        startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
  }

  async update(id: string, dto: UpdateCouponDto) {
    const current = await this.findOne(id);
    const discountType = dto.discountType ?? current.discountType;
    const discountValue = dto.discountValue ?? Number(current.discountValue);
    this.validateDiscount(discountType, discountValue);
    this.validateDates(
      dto.startsAt !== undefined ? dto.startsAt : current.startsAt?.toISOString(),
      dto.expiresAt !== undefined ? dto.expiresAt : current.expiresAt?.toISOString(),
    );
    return this.prisma.coupon.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
        ...(dto.discountValue !== undefined ? { discountValue: new Prisma.Decimal(dto.discountValue) } : {}),
        ...(dto.minimumTotal !== undefined ? { minimumTotal: dto.minimumTotal == null ? null : new Prisma.Decimal(dto.minimumTotal) } : {}),
        ...(dto.startsAt !== undefined ? { startsAt: dto.startsAt ? new Date(dto.startsAt) : null } : {}),
        ...(dto.expiresAt !== undefined ? { expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null } : {}),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.coupon.delete({ where: { id } });
    return { id };
  }

  private validateDiscount(type: string, value: number) {
    if (!Number.isFinite(value) || value <= 0 || (type === 'PERCENTAGE' && value > 100)) {
      throw new BadRequestException('Percentage discounts must be between 0.01 and 100; fixed discounts must be greater than zero.');
    }
  }

  private validateDates(startsAt?: string | null, expiresAt?: string | null) {
    if (startsAt && expiresAt && new Date(startsAt) > new Date(expiresAt)) {
      throw new BadRequestException('Coupon end date must be after its start date.');
    }
  }
}
