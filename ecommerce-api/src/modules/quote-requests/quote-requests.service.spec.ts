import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService } from '../../common/email.service.js';
import { QuoteRequestsService } from './quote-requests.service.js';

describe('QuoteRequestsService', () => {
  const product = { name: 'Canvas shelter', sku: 'CAN-001', slug: 'canvas-shelter' };

  let prisma: {
    product: { findFirst: ReturnType<typeof vi.fn> };
    storeSetting: { findUnique: ReturnType<typeof vi.fn> };
    auditLog: { create: ReturnType<typeof vi.fn> };
  };
  let emailService: { isConfigured: ReturnType<typeof vi.fn>; sendMail: ReturnType<typeof vi.fn> };
  let service: QuoteRequestsService;

  beforeEach(() => {
    prisma = {
      product: { findFirst: vi.fn().mockResolvedValue(product) },
      storeSetting: { findUnique: vi.fn().mockResolvedValue({ value: 'sales@example.com' }) },
      auditLog: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    emailService = {
      isConfigured: vi.fn().mockReturnValue(true),
      sendMail: vi.fn().mockResolvedValue(undefined),
    };
    service = new QuoteRequestsService(
      prisma as unknown as PrismaService,
      emailService as unknown as EmailService,
    );
  });

  it('persists the request to the audit log and emails the store', async () => {
    const result = await service.create({
      productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      customerName: '  Jamie Customer  ',
      customerEmail: 'jamie@example.com',
      customerPhone: '+254 700 000 000',
      quantity: 3,
      message: 'Please include delivery pricing.',
    });

    expect(result.message).toBe('Your quote request has been received.');
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'QUOTE_REQUEST',
          entityType: 'Product',
        }),
      }),
    );
    expect(emailService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'sales@example.com',
        subject: 'Quote request: Canvas shelter',
        text: expect.stringContaining('Quantity: 3'),
      }),
    );
  });

  it('rejects whitespace-only customer names', async () => {
    await expect(
      service.create({
        productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        customerName: '  ',
        customerEmail: 'jamie@example.com',
        quantity: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(emailService.sendMail).not.toHaveBeenCalled();
  });

  it('still persists even when store contactEmail is not set, and logs a warning', async () => {
    prisma.storeSetting.findUnique.mockResolvedValue(null);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const result = await service.create({
      productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      customerName: 'Jamie Customer',
      customerEmail: 'jamie@example.com',
      quantity: 1,
    });

    expect(result.message).toBe('Your quote request has been received.');
    expect(prisma.auditLog.create).toHaveBeenCalled();
    expect(emailService.sendMail).not.toHaveBeenCalled();
  });

  it('still persists even when SMTP is not configured, and logs a warning', async () => {
    emailService.isConfigured.mockReturnValue(false);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const result = await service.create({
      productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      customerName: 'Jamie Customer',
      customerEmail: 'jamie@example.com',
      quantity: 1,
    });

    expect(result.message).toBe('Your quote request has been received.');
    expect(prisma.auditLog.create).toHaveBeenCalled();
    expect(emailService.sendMail).not.toHaveBeenCalled();
  });

  it('rejects unavailable products', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(
      service.create({
        productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        customerName: 'Jamie Customer',
        customerEmail: 'jamie@example.com',
        quantity: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(emailService.sendMail).not.toHaveBeenCalled();
  });
});
