import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductGalleryImageDto } from './dto/update-product-gallery.dto.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  MAX_PRODUCT_IMAGES,
  removeStoredImage,
  removeUploadedFile,
  validateImageFile,
} from '../../common/image-storage.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const name = dto.name.trim();
    const slug = await this.generateUniqueSlug(name);
    const sku = `WW-${randomBytes(6).toString('hex').toUpperCase()}`;
    try {
      return await this.prisma.product.create({
        data: {
          name,
          slug,
          sku,
          shortDescription: dto.shortDescription?.trim() || null,
          description: dto.description?.trim() || null,
          regularPrice: dto.regularPrice?.toFixed(2),
          salePrice: dto.salePrice?.toFixed(2),
          specifications: dto.specifications?.map(({ name, value }) => ({ name: name.trim(), value: value.trim() })),
          stockQuantity: dto.stockQuantity ?? 0,
          categoryId: dto.categoryId || null,
          currency: dto.currency ?? 'KES',
          brandId: dto.brandId || null,
          status: dto.status ?? 'DRAFT',
          inventory: dto.stockQuantity
            ? {
                create: {
                  quantity: dto.stockQuantity,
                  movements: {
                    create: {
                      quantityDelta: dto.stockQuantity,
                      reason: 'Opening stock',
                    },
                  },
                },
              }
            : { create: { quantity: 0 } },
        },
        include: {
          category: true,
          brand: true,
          images: { orderBy: { sortOrder: 'asc' } },
          inventory: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          const targets = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : String(error.meta?.target ?? 'slug or SKU');
          throw new ConflictException(`A product already uses this ${targets}. Choose a unique product slug and SKU.`);
        }
        if (error.code === 'P2003') {
          throw new BadRequestException('The selected category or brand is no longer available. Refresh the form and try again.');
        }
      }
      throw error;
    }
  }

  private async generateUniqueSlug(name: string) {
    const base = name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'product';

    for (let suffix = 1; suffix <= 100; suffix += 1) {
      const slug = suffix === 1 ? base : `${base}-${suffix}`;
      const existing = await this.prisma.product.findUnique({ where: { slug }, select: { id: true } });
      if (!existing) return slug;
    }

    return `${base}-${randomBytes(4).toString('hex')}`;
  }

  findAll(categorySlug?: string, query?: string) {
    return this.prisma.product.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { description: { contains: query, mode: 'insensitive' } },
                { sku: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' } },
        inventory: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAllAdmin(query?: string, status?: string) {
    return this.prisma.product.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status: status as any } : {}),
        ...(query
          ? {
              OR: [
                { name: { contains: query, mode: 'insensitive' } },
                { sku: { contains: query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        inventory: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findOneAdmin(id: string) {
    return this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' } },
        variants: true,
        inventory: true,
      },
    });
  }

  findOne(id: string) {
    return this.prisma.product.findFirst({
      where: { id, deletedAt: null, status: 'ACTIVE' },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' } },
        variants: true,
        inventory: true,
      },
    });
  }

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'ACTIVE', deletedAt: null },
      include: {
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' } },
        variants: true,
        inventory: true,
      },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    try {
      return await this.prisma.product.update({
        where: { id },
        data: {
          name: dto.name,
          slug: dto.slug,
          sku: dto.sku,
          shortDescription: dto.shortDescription,
          description: dto.description,
          regularPrice: dto.regularPrice?.toFixed(2),
          salePrice: dto.salePrice?.toFixed(2),
          specifications: dto.specifications?.map(({ name, value }) => ({ name, value })),
          categoryId: dto.categoryId,
          currency: dto.currency,
          brandId: dto.brandId,
          status: dto.status,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          const targets = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : String(error.meta?.target ?? 'slug or SKU');
          throw new ConflictException(`A product already uses this ${targets}. Choose a unique value.`);
        }
        if (error.code === 'P2003') {
          throw new BadRequestException('The selected category or brand is no longer available. Refresh the form and try again.');
        }
        if (error.code === 'P2025') {
          throw new NotFoundException('Product not found');
        }
      }
      throw error;
    }
  }

  async uploadImages(productId: string, files: Express.Multer.File[]) {
    try {
      for (const file of files) validateImageFile(file);

      const product = await this.prisma.product.findFirst({
        where: { id: productId, deletedAt: null },
        select: { id: true },
      });
      if (!product) throw new NotFoundException('Product not found');

      const [imageCount, lastImages] = await Promise.all([
        this.prisma.productImage.count({ where: { productId } }),
        this.prisma.productImage.findMany({
          where: { productId },
          select: { sortOrder: true },
          orderBy: { sortOrder: 'desc' },
          take: 1,
        }),
      ]);
      if (imageCount + files.length > MAX_PRODUCT_IMAGES) {
        throw new BadRequestException(`A product can have at most ${MAX_PRODUCT_IMAGES} images`);
      }
      const firstSortOrder = lastImages.length ? lastImages[0].sortOrder + 1 : 0;

      return this.prisma.$transaction(
        files.map((file, index) =>
          this.prisma.productImage.create({
            data: {
              productId,
              url: `/uploads/${file.filename}`,
              altText: null,
              sortOrder: firstSortOrder + index,
            },
          }),
        ),
      );
    } catch (error) {
      for (const file of files) removeUploadedFile(file.path);
      throw error;
    }
  }

  async updateGallery(productId: string, images: ProductGalleryImageDto[]) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const existing = await this.prisma.productImage.findMany({
      where: { productId },
      select: { id: true },
    });
    const imageIds = images.map(({ id }) => id);
    const uniqueIds = new Set(imageIds);
    if (
      uniqueIds.size !== imageIds.length ||
      uniqueIds.size !== existing.length ||
      existing.some(({ id }) => !uniqueIds.has(id))
    ) {
      throw new BadRequestException('Gallery must include each product image exactly once');
    }

    await this.prisma.$transaction(
      images.map(({ id, altText }, sortOrder) =>
        this.prisma.productImage.update({
          where: { id },
          data: { sortOrder, altText: altText?.trim() || null },
        }),
      ),
    );
    return this.prisma.productImage.findMany({
      where: { productId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async removeImage(productId: string, imageId: string) {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
      select: { id: true, url: true },
    });
    if (!image) throw new NotFoundException('Product image not found');

    await this.prisma.productImage.delete({ where: { id: imageId } });
    removeStoredImage(image.url);

    const remaining = await this.prisma.productImage.findMany({
      where: { productId },
      select: { id: true },
      orderBy: { sortOrder: 'asc' },
    });
    await this.prisma.$transaction(
      remaining.map(({ id }, sortOrder) =>
        this.prisma.productImage.update({ where: { id }, data: { sortOrder } }),
      ),
    );
    return { removed: true };
  }

  remove(id: string) {
    return this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
  }

  async permanentDelete(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id },
      select: { id: true, images: { select: { url: true } } },
    });
    if (!product) throw new NotFoundException('Product not found');
    // Remove stored image files before deleting the record
    for (const image of product.images) {
      removeStoredImage(image.url);
    }
    await this.prisma.product.delete({ where: { id } });
    return { deleted: true };
  }
}
