import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';

describe('ProductsService descriptions and specifications', () => {
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
    product: {
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
    productImage: {
      count: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: ProductsService;

  beforeEach(() => {
    prisma = {
      $transaction: vi.fn((operations) => Promise.all(operations)),
      product: {
        create: vi.fn().mockResolvedValue({ id: 'product-1' }),
        update: vi.fn().mockResolvedValue({ id: 'product-1' }),
        findFirst: vi.fn().mockResolvedValue({ id: 'product-1' }),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      productImage: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'image-1' }),
        update: vi.fn().mockResolvedValue({}),
        delete: vi.fn().mockResolvedValue({}),
      },
    };
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  it('persists descriptions and specifications when creating a product', async () => {
    await service.create({
      name: 'Canvas shelter',
      slug: 'canvas-shelter',
      sku: 'CAN-001',
      shortDescription: 'A weather-resistant shelter.',
      description: 'Full product description.',
      specifications: [{ name: 'Material', value: 'Canvas' }],
    } as CreateProductDto);

    expect(prisma.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shortDescription: 'A weather-resistant shelter.',
          description: 'Full product description.',
          specifications: [{ name: 'Material', value: 'Canvas' }],
        }),
      }),
    );
  });

  it('persists changed descriptions and specifications when updating a product', async () => {
    await service.update('product-1', {
      shortDescription: 'Updated summary.',
      description: 'Updated product details.',
      specifications: [{ name: 'Capacity', value: 'Four people' }],
    } as UpdateProductDto);

    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 'product-1' },
      data: expect.objectContaining({
        shortDescription: 'Updated summary.',
        description: 'Updated product details.',
        specifications: [{ name: 'Capacity', value: 'Four people' }],
      }),
    });
  });

  it('updates the order and alt text for all product gallery images', async () => {
    prisma.productImage.findMany
      .mockResolvedValueOnce([{ id: 'image-1' }, { id: 'image-2' }])
      .mockResolvedValueOnce([
        { id: 'image-2', sortOrder: 0, altText: 'Primary view' },
        { id: 'image-1', sortOrder: 1, altText: 'Side view' },
      ]);

    await service.updateGallery('product-1', [
      { id: 'image-2', altText: 'Primary view' },
      { id: 'image-1', altText: 'Side view' },
    ]);

    expect(prisma.productImage.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'image-2' },
      data: { sortOrder: 0, altText: 'Primary view' },
    });
    expect(prisma.productImage.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'image-1' },
      data: { sortOrder: 1, altText: 'Side view' },
    });
  });

  it('rejects gallery updates that omit existing images', async () => {
    prisma.productImage.findMany.mockResolvedValue([{ id: 'image-1' }, { id: 'image-2' }]);

    await expect(
      service.updateGallery('product-1', [{ id: 'image-1', altText: 'Only image' }]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
