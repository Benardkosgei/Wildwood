import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateReviewDto } from './dto/create-review.dto.js';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(customerId: string, dto: CreateReviewDto) {
    // Verify the customer exists as a profile
    const profile = await this.prisma.customerProfile.findUnique({
      where: { userId: customerId },
      select: { id: true },
    });
    if (!profile) {
      throw new BadRequestException('Customer profile not found.');
    }

    // Verify the product exists
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, deletedAt: null },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    // Verify the customer has a delivered order containing this product
    const deliveredOrderItem = await this.prisma.orderItem.findFirst({
      where: {
        productId: dto.productId,
        order: {
          customerId: profile.id,
          status: 'DELIVERED',
        },
      },
      select: { id: true },
    });
    if (!deliveredOrderItem) {
      throw new BadRequestException(
        'You can only review products from your delivered orders.',
      );
    }

    // Check for existing review
    const existing = await this.prisma.review.findFirst({
      where: { productId: dto.productId, customerId: profile.id },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException('You have already reviewed this product.');
    }

    return this.prisma.review.create({
      data: {
        productId: dto.productId,
        customerId: profile.id,
        rating: dto.rating,
        title: dto.title?.trim() || null,
        body: dto.body?.trim() || null,
        approved: false,
      },
      include: {
        customer: { select: { firstName: true, lastName: true } },
      },
    });
  }

  findAllForProduct(productId: string) {
    return this.prisma.review.findMany({
      where: { productId, approved: true },
      include: {
        customer: { select: { firstName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAllAdmin() {
    return this.prisma.review.findMany({
      include: {
        product: { select: { id: true, name: true } },
        customer: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveReview(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!review) throw new NotFoundException('Review not found.');
    return this.prisma.review.update({ where: { id }, data: { approved: true } });
  }

  async removeReview(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!review) throw new NotFoundException('Review not found.');
    await this.prisma.review.delete({ where: { id } });
    return { id };
  }
}
