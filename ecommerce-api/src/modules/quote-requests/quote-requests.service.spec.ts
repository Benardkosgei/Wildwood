import { BadRequestException, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { QuoteRequestsService } from './quote-requests.service.js';

const mailer = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
  close: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: mailer.createTransport,
  },
}));

describe('QuoteRequestsService', () => {
  const product = { name: 'Canvas shelter', sku: 'CAN-001', slug: 'canvas-shelter' };
  let prisma: {
    product: { findFirst: ReturnType<typeof vi.fn> };
    storeSetting: { findUnique: ReturnType<typeof vi.fn> };
  };
  let service: QuoteRequestsService;

  beforeEach(() => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('SMTP_SECURE', 'false');
    vi.stubEnv('SMTP_USER', 'store@example.com');
    vi.stubEnv('SMTP_PASSWORD', 'test-password');
    vi.stubEnv('SMTP_FROM', 'Wildwood Store <store@example.com>');

    mailer.createTransport.mockReturnValue({
      sendMail: mailer.sendMail,
      close: mailer.close,
    });
    mailer.sendMail.mockResolvedValue({ messageId: 'test-message' });

    prisma = {
      product: { findFirst: vi.fn().mockResolvedValue(product) },
      storeSetting: { findUnique: vi.fn().mockResolvedValue({ value: 'sales@example.com' }) },
    };
    service = new QuoteRequestsService(prisma as unknown as PrismaService);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('emails the store with product and customer details', async () => {
    const result = await service.create({
      productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      customerName: '  Jamie Customer  ',
      customerEmail: 'jamie@example.com',
      customerPhone: '+254 700 000 000',
      quantity: 3,
      message: 'Please include delivery pricing.',
    });

    expect(result.message).toBe('Your quote request has been sent to the store.');
    expect(prisma.product.findFirst).toHaveBeenCalledWith({
      where: {
        id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: { name: true, sku: true, slug: true },
    });
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      auth: { user: 'store@example.com', pass: 'test-password' },
    });
    expect(mailer.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'sales@example.com',
        replyTo: { name: 'Jamie Customer', address: 'jamie@example.com' },
        subject: 'Quote request: Canvas shelter',
        text: expect.stringContaining('Quantity: 3'),
      }),
    );
    expect(mailer.sendMail.mock.calls[0][0].text).toContain('Please include delivery pricing.');
    expect(mailer.close).toHaveBeenCalledOnce();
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
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });

  it('rejects requests when the store contact email is missing', async () => {
    prisma.storeSetting.findUnique.mockResolvedValue(null);

    await expect(
      service.create({
        productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        customerName: 'Jamie Customer',
        customerEmail: 'jamie@example.com',
        quantity: 1,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('rejects requests when SMTP is not configured', async () => {
    vi.stubEnv('SMTP_HOST', '');

    await expect(
      service.create({
        productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        customerName: 'Jamie Customer',
        customerEmail: 'jamie@example.com',
        quantity: 1,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('reports delivery failures instead of confirming the request', async () => {
    mailer.sendMail.mockRejectedValue(new Error('SMTP unavailable'));
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(
      service.create({
        productId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        customerName: 'Jamie Customer',
        customerEmail: 'jamie@example.com',
        quantity: 1,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(mailer.close).toHaveBeenCalledOnce();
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
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });
});
