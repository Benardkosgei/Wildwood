import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CheckoutService } from './checkout.service.js';
import { PaymentProvidersService } from './payment-providers.service.js';

describe('PaymentProvidersService & CheckoutService', () => {
  let providers: PaymentProvidersService;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PAYMENT_SIMULATION_MODE', 'true');
    vi.stubEnv('PAY_ON_DELIVERY_ENABLED', 'true');
    providers = new PaymentProvidersService();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('normalizes Kenyan M-Pesa phone numbers and rejects invalid numbers', () => {
    expect(providers.normalizeMpesaPhone('0712 345 678')).toBe('254712345678');
    expect(providers.normalizeMpesaPhone('+254712345678')).toBe('254712345678');
    expect(providers.normalizeMpesaPhone('0112345678')).toBe('254112345678');
    expect(() => providers.normalizeMpesaPhone('12345')).toThrow(BadRequestException);
  });

  it('verifies Stripe webhook HMAC-SHA256 signatures with timestamp tolerance', () => {
    const secret = 'whsec_test_secret_123';
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', secret);
    const payload = Buffer.from(JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' }));
    const timestamp = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', secret)
      .update(`${timestamp}.${payload.toString('utf8')}`)
      .digest('hex');

    expect(providers.verifyStripeWebhookSignature(payload, `t=${timestamp},v1=${sig}`)).toBe(true);
    expect(providers.verifyStripeWebhookSignature(payload, `t=${timestamp},v1=${'0'.repeat(64)}`)).toBe(
      false,
    );
  });

  it('rejects mismatched split payment totals during checkout', async () => {
    const prisma = {
      cart: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'cart-1',
          items: [
            {
              id: 'item-1',
              productId: 'prod-1',
              variantId: null,
              quantity: 1,
              product: {
                id: 'prod-1',
                name: 'Safari Tent',
                sku: 'WW-ST-01',
                status: 'ACTIVE',
                deletedAt: null,
                regularPrice: '5000',
                salePrice: null,
                currency: 'KES',
                stockQuantity: 5,
                inventory: [],
              },
              variant: null,
            },
          ],
        }),
      },
      storeSetting: {
        findUnique: vi.fn().mockResolvedValue({ value: 'KES' }),
      },
    };
    const service = new CheckoutService(
      prisma as unknown as PrismaService,
      providers,
      { validateAndApplyCoupon: vi.fn() } as any,
      { sendMail: vi.fn() } as any,
    );

    await expect(
      service.createCheckout({
        guestKey: 'guest-1',
        shippingAddress: {
          recipient: 'Amina',
          phone: '0712345678',
          line1: 'Ngong Road',
          county: 'Nairobi',
          town: 'Nairobi',
        },
        payments: [
          { method: 'MPESA', amount: 2000, mpesaPhone: '0712345678' },
          { method: 'CARD', amount: 1000 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates an order with split M-Pesa, Card, and Pay on Delivery payments', async () => {
    const createdPayments: Array<{ id: string; reference: string; channel: string; amount: string }> = [];
    const tx = {
      inventory: { findMany: vi.fn().mockResolvedValue([]) },
      product: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      order: {
        create: vi.fn().mockResolvedValue({
          id: 'order-1',
          orderNumber: 'WW-20261206-ABCDEF',
        }),
      },
      payment: {
        create: vi.fn().mockImplementation(async ({ data }: { data: { reference: string; channel: string; amount: string } }) => {
          const rec = {
            id: `pay-${createdPayments.length + 1}`,
            reference: data.reference,
            channel: data.channel,
            amount: data.amount,
          };
          createdPayments.push(rec);
          return rec;
        }),
      },
      cartItem: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };

    const prisma = {
      cart: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'cart-1',
          items: [
            {
              id: 'item-1',
              productId: 'prod-1',
              variantId: null,
              quantity: 2,
              product: {
                id: 'prod-1',
                name: 'Camp Chair',
                sku: 'WW-CC-01',
                status: 'ACTIVE',
                deletedAt: null,
                regularPrice: '2500',
                salePrice: null,
                currency: 'KES',
                stockQuantity: 10,
                inventory: [],
              },
              variant: null,
            },
          ],
        }),
      },
      storeSetting: {
        findUnique: vi.fn().mockResolvedValue({ value: 'KES' }),
      },
      $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
      payment: {
        update: vi.fn().mockResolvedValue({}),
      },
      order: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: 'order-1',
          orderNumber: 'WW-20261206-ABCDEF',
          status: 'PENDING_PAYMENT',
          currency: 'KES',
          payableTotal: '5000',
          payments: createdPayments,
        }),
      },
    };

    const service = new CheckoutService(
      prisma as unknown as PrismaService,
      providers,
      { validateAndApplyCoupon: vi.fn() } as any,
      { sendMail: vi.fn() } as any,
    );
    const result = await service.createCheckout({
      guestKey: 'guest-1',
      shippingAddress: {
        recipient: 'Amina',
        phone: '0712345678',
        line1: 'Ngong Road',
        county: 'Nairobi',
        town: 'Nairobi',
      },
      payments: [
        { method: 'MPESA', amount: 2000, mpesaPhone: '0712345678' },
        { method: 'CARD', amount: 2000 },
        { method: 'PAY_ON_DELIVERY', amount: 1000 },
      ],
    });

    expect(createdPayments).toHaveLength(3);
    expect(result.nextActions.mpesa?.message).toBeTruthy();
    expect(result.nextActions.card?.checkoutUrl).toBeNull();
    expect(result.nextActions.payOnDelivery?.amount).toBe(1000);
    expect(result.orderViewToken).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects M-Pesa webhook when callback secret does not match', async () => {
    vi.stubEnv('MPESA_CALLBACK_SECRET', 'expected-secret');
    const service = new CheckoutService(
      {} as unknown as PrismaService,
      providers,
      { validateAndApplyCoupon: vi.fn() } as any,
      { sendMail: vi.fn() } as any,
    );

    await expect(
      service.handleMpesaWebhook(
        { Body: { stkCallback: { CheckoutRequestID: 'ws_123', ResultCode: 0 } } },
        'wrong-secret',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('processes an M-Pesa webhook and confirms the order', async () => {
    const tx = {
      payment: { update: vi.fn().mockResolvedValue({}) },
      paymentWebhookEvent: { create: vi.fn().mockResolvedValue({}) },
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'order-1',
          status: 'PENDING_PAYMENT',
          payments: [{ channel: 'MPESA', status: 'SUCCESSFUL' }],
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      orderStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    };
    const prisma = {
      paymentWebhookEvent: { findUnique: vi.fn().mockResolvedValue(null) },
      payment: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'pay-1',
          orderId: 'order-1',
          status: 'PENDING',
        }),
      },
      $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const service = new CheckoutService(
      prisma as unknown as PrismaService,
      providers,
      { validateAndApplyCoupon: vi.fn() } as any,
      { sendMail: vi.fn() } as any,
    );

    const response = await service.handleMpesaWebhook({
      Body: {
        stkCallback: {
          CheckoutRequestID: 'ws_CO_12345',
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [{ Name: 'MpesaReceiptNumber', Value: 'UB123XYZ' }],
          },
        },
      },
    });

    expect(response).toEqual({ ResultCode: 0, ResultDesc: 'Accepted' });
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'SUCCESSFUL',
          providerReference: 'UB123XYZ',
        }),
      }),
    );
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: 'order-1' },
      data: { status: 'PAYMENT_CONFIRMED' },
    });
  });
});
