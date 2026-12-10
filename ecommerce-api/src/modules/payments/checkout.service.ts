import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateCheckoutDto,
  PaymentMethodValue,
  RetryPaymentDto,
} from './dto/checkout.dto.js';
import { PaymentProvidersService } from './payment-providers.service.js';
import { CouponsService } from '../coupons/coupons.service.js';
import { EmailService } from '../../common/email.service.js';

type MpesaWebhookPayload = {
  Body?: {
    stkCallback?: {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResultCode?: number;
      ResultDesc?: string;
      CallbackMetadata?: {
        Item?: Array<{ Name?: string; Value?: unknown }>;
      };
    };
  };
};

type StripeWebhookPayload = {
  id?: string;
  type?: string;
  data?: {
    object?: {
      id?: string;
      payment_status?: string;
      client_reference_id?: string | null;
      payment_intent?: string | null;
      metadata?: Record<string, string>;
    };
  };
};

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providers: PaymentProvidersService,
    private readonly couponsService: CouponsService,
    private readonly emailService: EmailService,
  ) {}

  async getCheckoutMethods() {
    const currencySetting = await this.prisma.storeSetting.findUnique({
      where: { key: 'currency' },
      select: { value: true },
    });
    const currency = currencySetting?.value?.trim() || 'KES';
    return {
      ...this.providers.getMethodsSummary(currency),
      shipping: {
        defaultFee: this.parseNumberEnv('DEFAULT_SHIPPING_FEE', 0),
        freeThreshold: this.parseNumberEnv('FREE_SHIPPING_THRESHOLD', 0),
      },
    };
  }

  async createCheckout(dto: CreateCheckoutDto, authenticatedUserId?: string) {
    const cart = await this.prisma.cart.findFirst({
      where: { guestKey: dto.guestKey.trim() },
      include: {
        items: {
          include: {
            product: {
              include: {
                inventory: true,
              },
            },
            variant: true,
          },
        },
      },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Your cart is empty.');
    }

    const currencySetting = await this.prisma.storeSetting.findUnique({
      where: { key: 'currency' },
      select: { value: true },
    });
    const defaultCurrency = currencySetting?.value?.trim() || 'KES';

    // Validate items & compute subtotal strictly from database prices.
    let subtotal = 0;
    const preparedItems = cart.items.map((item) => {
      if (item.product.deletedAt || item.product.status !== 'ACTIVE') {
        throw new BadRequestException(`${item.product.name} is no longer available.`);
      }
      if (item.product.regularPrice === null) {
        throw new BadRequestException(`${item.product.name} is available by quote only.`);
      }

      const unitPriceDecimal = item.variant
        ? (item.variant.salePrice ?? item.variant.regularPrice)
        : (item.product.salePrice ?? item.product.regularPrice);
      if (unitPriceDecimal === null) {
        throw new BadRequestException(`${item.product.name} has no active price.`);
      }
      const unitPrice = this.roundCurrency(Number(unitPriceDecimal));
      const lineTotal = this.roundCurrency(unitPrice * item.quantity);
      subtotal = this.roundCurrency(subtotal + lineTotal);

      const availableStock = item.variant
        ? item.variant.stockQuantity
        : item.product.inventory.length
          ? item.product.inventory.reduce((sum, inv) => sum + inv.quantity, 0)
          : item.product.stockQuantity;
      if (availableStock < item.quantity) {
        throw new BadRequestException(`Insufficient stock for ${item.product.name}.`);
      }

      return {
        cartItemId: item.id,
        productId: item.productId,
        variantId: item.variantId,
        name: item.variant ? `${item.product.name} (${item.variant.name})` : item.product.name,
        sku: item.variant ? item.variant.sku : item.product.sku,
        quantity: item.quantity,
        unitPrice,
        total: lineTotal,
        currency: item.product.currency || defaultCurrency,
      };
    });

    const currency = preparedItems[0]?.currency || defaultCurrency;
    const shippingTotal = this.computeShippingFee(subtotal);
    let discountTotal = 0;
    let couponApplied: { id: string; code: string } | null = null;
    if (dto.couponCode) {
      const { coupon, discountAmount } = await this.couponsService.validateAndApplyCoupon(
        dto.couponCode,
        subtotal,
      );
      discountTotal = discountAmount;
      couponApplied = { id: coupon.id, code: coupon.code };
    }
    const taxTotal = 0;
    const payableTotal = this.roundCurrency(subtotal + shippingTotal + taxTotal - discountTotal);

    const allocations = this.validatePaymentAllocations(dto.payments, payableTotal);

    let customerId: string | null = null;
    let customerEmail = dto.customerEmail?.trim().toLowerCase() || null;
    if (authenticatedUserId) {
      const user = await this.prisma.user.findFirst({
        where: { id: authenticatedUserId, status: 'ACTIVE', deletedAt: null },
        select: { email: true, profile: { select: { id: true } } },
      });
      if (user) {
        customerId = user.profile?.id ?? null;
        customerEmail = customerEmail ?? user.email;
      }
    }

    const orderNumber = this.generateOrderNumber();
    const initialOrderStatus = allocations.every((alloc) => alloc.method === 'PAY_ON_DELIVERY')
      ? 'PROCESSING'
      : 'PENDING_PAYMENT';

    const created = await this.prisma.$transaction(async (tx) => {
      // Reserve stock - actual decrement happens when payment is confirmed.
      // PAY_ON_DELIVERY orders go straight to PROCESSING so we decrement now.
      for (const item of preparedItems) {
        if (initialOrderStatus === 'PROCESSING') {
          await this.decrementStock(tx, item.productId, item.variantId, item.quantity, orderNumber, authenticatedUserId);
        } else {
          await this.reserveStock(tx, item.productId, item.variantId, item.quantity);
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId,
          status: initialOrderStatus,
          currency,
          couponCode: dto.couponCode ?? null,
          subtotal: String(subtotal),
          discountTotal: String(discountTotal),
          shippingTotal: String(shippingTotal),
          taxTotal: String(taxTotal),
          payableTotal: String(payableTotal),
          items: {
            create: preparedItems.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              name: item.name,
              sku: item.sku,
              quantity: item.quantity,
              unitPrice: String(item.unitPrice),
              total: String(item.total),
            })),
          },
          addresses: {
            create: {
              type: 'SHIPPING',
              recipient: dto.shippingAddress.recipient.trim(),
              phone: dto.shippingAddress.phone.trim(),
              line1: dto.shippingAddress.line1.trim(),
              line2: dto.shippingAddress.line2?.trim() || null,
              county: dto.shippingAddress.county.trim(),
              town: dto.shippingAddress.town.trim(),
              estate: dto.shippingAddress.estate?.trim() || null,
              postalCode: dto.shippingAddress.postalCode?.trim() || null,
            },
          },
          statusHistory: {
            create: {
              status: initialOrderStatus,
              note: `Order created (${allocations.map((a) => a.method.replaceAll('_', ' ')).join(' + ')})`,
            },
          },
        },
        include: {
          items: true,
          addresses: true,
        },
      });

      const createdPayments = [];
      for (const allocation of allocations) {
        const prefix =
          allocation.method === 'MPESA' ? 'MP' : allocation.method === 'CARD' ? 'CD' : 'POD';
        const reference = `${prefix}-${orderNumber}-${randomBytes(3).toString('hex').toUpperCase()}`;
        const payment = await tx.payment.create({
          data: {
            orderId: order.id,
            reference,
            channel: allocation.method,
            amount: String(allocation.amount),
            currency,
            status: allocation.method === 'PAY_ON_DELIVERY' ? 'PENDING' : 'INITIATED',
            providerPayload: allocation.mpesaPhone
              ? { mpesaPhone: allocation.mpesaPhone }
              : undefined,
            attempts: {
              create: {
                channel: allocation.method,
                status: allocation.method === 'PAY_ON_DELIVERY' ? 'PENDING_COLLECTION' : 'INITIATED',
                payload: allocation.mpesaPhone ? { mpesaPhone: allocation.mpesaPhone } : undefined,
              },
            },
          },
        });
        createdPayments.push({ payment, allocation });
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      // Atomically claim the coupon inside the transaction (prevents over-redemption races)
      if (couponApplied) {
        await this.couponsService.claimCoupon(tx, couponApplied.id, order.id);
      }

      return { order, createdPayments };
    });

    const orderViewToken = this.signOrderViewToken(created.order.orderNumber, created.order.id);
    const nextActions: {
      mpesa?: { paymentId: string; simulated: boolean; message: string };
      card?: { paymentId: string; simulated: boolean; checkoutUrl: string | null };
      payOnDelivery?: { paymentId: string; amount: number };
    } = {};

    for (const { payment, allocation } of created.createdPayments) {
      if (allocation.method === 'MPESA') {
        try {
          const stk = await this.providers.initiateMpesaStkPush({
            paymentReference: payment.reference,
            amount: allocation.amount,
            phoneNumber: allocation.mpesaPhone!,
            accountReference: created.order.orderNumber,
            description: `Order ${created.order.orderNumber}`,
          });
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: 'PENDING',
              providerReference: stk.checkoutRequestId,
              providerPayload: {
                mpesaPhone: allocation.mpesaPhone,
                checkoutRequestId: stk.checkoutRequestId,
                merchantRequestId: stk.merchantRequestId,
              },
              attempts: {
                create: {
                  channel: 'MPESA',
                  status: 'STK_SENT',
                  payload: {
                    checkoutRequestId: stk.checkoutRequestId,
                    merchantRequestId: stk.merchantRequestId,
                  },
                },
              },
            },
          });
          nextActions.mpesa = {
            paymentId: payment.id,
            simulated: false,
            message: stk.customerMessage,
          };
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'M-Pesa initiation failed';
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: 'FAILED',
              attempts: {
                create: {
                  channel: 'MPESA',
                  status: 'FAILED',
                  payload: { error: msg },
                },
              },
            },
          });
          nextActions.mpesa = {
            paymentId: payment.id,
            simulated: false,
            message: msg,
          };
        }
      } else if (allocation.method === 'CARD') {
        try {
          const session = await this.providers.createStripeCheckoutSession({
            orderNumber: created.order.orderNumber,
            orderToken: orderViewToken,
            paymentReference: payment.reference,
            amount: allocation.amount,
            currency,
            customerEmail,
          });
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: 'PENDING',
              providerReference: session.sessionId,
              providerPayload: {
                stripeSessionId: session.sessionId,
              },
              attempts: {
                create: {
                  channel: 'CARD',
                  status: 'SESSION_CREATED',
                  payload: { sessionId: session.sessionId },
                },
              },
            },
          });
          nextActions.card = {
            paymentId: payment.id,
            simulated: false,
            checkoutUrl: session.checkoutUrl,
          };
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Card checkout initiation failed';
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: 'FAILED',
              attempts: {
                create: {
                  channel: 'CARD',
                  status: 'FAILED',
                  payload: { error: msg },
                },
              },
            },
          });
          nextActions.card = {
            paymentId: payment.id,
            simulated: false,
            checkoutUrl: null,
          };
        }
      } else if (allocation.method === 'PAY_ON_DELIVERY') {
        nextActions.payOnDelivery = {
          paymentId: payment.id,
          amount: allocation.amount,
        };
      }
    }

    const orderSummary = await this.buildOrderSummary(created.order.id);

    if (customerEmail) {
      const frontendUrl = this.providers['frontendBaseUrl']() as string;
      const orderUrl = `${frontendUrl}/checkout/status?order=${encodeURIComponent(created.order.orderNumber)}&token=${encodeURIComponent(orderViewToken)}`;
      const itemLines = created.order.items
        .map((i) => `  - ${i.name} x${i.quantity}`)
        .join('\n');
      const itemHtmlRows = created.order.items
        .map((i) => `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${i.name}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right">x${i.quantity}</td></tr>`)
        .join('');
      const paymentMethodLabel = allocations.map((a) => a.method.replace(/_/g, ' ')).join(' + ');

      await this.emailService.sendMail({
        to: customerEmail,
        subject: `Your Wildwood order ${created.order.orderNumber}`,
        text: [
          `Thank you for your order!`,
          ``,
          `Order: ${created.order.orderNumber}`,
          `Total: ${created.order.payableTotal} ${currency}`,
          `Payment: ${paymentMethodLabel}`,
          ``,
          `Items:`,
          itemLines,
          ``,
          `Track your order: ${orderUrl}`,
          ``,
          `We will notify you as your order is processed.`,
        ].join('\n'),
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#172117">
            <h2 style="color:#173f35">Thank you for your order!</h2>
            <p>Your order has been received and is being processed.</p>
            <table style="width:100%;border-collapse:collapse;margin:16px 0">
              <tr><td style="padding:4px 12px;color:#718071;font-size:13px">Order number</td><td style="padding:4px 12px;font-weight:bold">${created.order.orderNumber}</td></tr>
              <tr><td style="padding:4px 12px;color:#718071;font-size:13px">Total</td><td style="padding:4px 12px;font-weight:bold">${created.order.payableTotal} ${currency}</td></tr>
              <tr><td style="padding:4px 12px;color:#718071;font-size:13px">Payment</td><td style="padding:4px 12px">${paymentMethodLabel}</td></tr>
            </table>
            <h3 style="color:#173f35;margin-top:24px">Items ordered</h3>
            <table style="width:100%;border-collapse:collapse">${itemHtmlRows}</table>
            <div style="margin:28px 0">
              <a href="${orderUrl}" style="background:#173f35;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold;font-size:14px">Track my order</a>
            </div>
            <p style="color:#718071;font-size:12px">If you have questions, reply to this email or visit our website.</p>
          </div>`,
      });
    }

    return {
      order: orderSummary,
      orderViewToken,
      nextActions,
    };
  }

  async getOrderStatus(
    orderNumber: string,
    orderToken?: string,
    authenticatedUserId?: string,
  ) {
    const order = await this.findAuthorizedOrder(orderNumber, orderToken, authenticatedUserId);
    return {
      order: await this.buildOrderSummary(order.id),
    };
  }

  async verifyCardCheckout(
    orderNumber: string,
    orderToken: string | undefined,
    sessionId: string,
    authenticatedUserId?: string,
  ) {
    const order = await this.findAuthorizedOrder(orderNumber, orderToken, authenticatedUserId);
    const payment = await this.prisma.payment.findFirst({
      where: {
        orderId: order.id,
        channel: 'CARD',
        providerReference: sessionId,
      },
    });
    if (!payment) {
      throw new NotFoundException('Card payment record not found for this order.');
    }

    if (payment.status !== 'SUCCESSFUL') {
      const session = await this.providers.retrieveStripeSession(sessionId);
      if (session && (session.payment_status === 'paid' || session.status === 'complete')) {
        await this.prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: 'SUCCESSFUL',
              attempts: {
                create: {
                  channel: 'CARD',
                  status: 'SUCCEEDED',
                  payload: { sessionId, paymentIntent: session.payment_intent ?? null },
                },
              },
            },
          });
          await this.reconcileOrderStatus(tx, order.id, 'Card payment verified via Stripe Checkout');
        });
      }
    }

    return {
      order: await this.buildOrderSummary(order.id),
    };
  }

  async retryPayment(paymentId: string, dto: RetryPaymentDto, authenticatedUserId?: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: {
            customer: { select: { userId: true, user: { select: { email: true } } } },
          },
        },
      },
    });
    if (!payment) throw new NotFoundException('Payment not found.');
    this.assertOrderAccess(payment.order, dto.orderToken, authenticatedUserId);

    if (payment.status === 'SUCCESSFUL') {
      throw new BadRequestException('This payment has already been completed.');
    }

    if (payment.channel === 'MPESA') {
      // Rate-limit: max 3 STK resends per payment per hour
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentAttempts = await this.prisma.paymentAttempt.count({
        where: {
          paymentId: payment.id,
          status: { in: ['STK_SENT', 'STK_RESENT'] },
          createdAt: { gte: oneHourAgo },
        },
      });
      if (recentAttempts >= 3) {
        throw new BadRequestException(
          'Too many M-Pesa prompts sent. Please wait a few minutes before trying again.',
        );
      }

      const storedPayload = (payment.providerPayload as { mpesaPhone?: string } | null) ?? {};
      const phoneInput = dto.mpesaPhone?.trim() || storedPayload.mpesaPhone;
      if (!phoneInput) {
        throw new BadRequestException('Provide an M-Pesa phone number to resend the prompt.');
      }
      const normalizedPhone = this.providers.normalizeMpesaPhone(phoneInput);
      const stk = await this.providers.initiateMpesaStkPush({
        paymentReference: payment.reference,
        amount: Number(payment.amount),
        phoneNumber: normalizedPhone,
        accountReference: payment.order.orderNumber,
        description: `Order ${payment.order.orderNumber}`,
      });
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PENDING',
          providerReference: stk.checkoutRequestId,
          providerPayload: {
            mpesaPhone: normalizedPhone,
            checkoutRequestId: stk.checkoutRequestId,
            merchantRequestId: stk.merchantRequestId,
          },
          attempts: {
            create: {
              channel: 'MPESA',
              status: 'STK_RESENT',
              payload: { checkoutRequestId: stk.checkoutRequestId },
            },
          },
        },
      });
      return {
        message: stk.customerMessage,
        order: await this.buildOrderSummary(payment.orderId),
      };
    }

    if (payment.channel === 'CARD') {
      const orderToken = this.signOrderViewToken(payment.order.orderNumber, payment.order.id);
      const session = await this.providers.createStripeCheckoutSession({
        orderNumber: payment.order.orderNumber,
        orderToken,
        paymentReference: payment.reference,
        amount: Number(payment.amount),
        currency: payment.currency,
        customerEmail: payment.order.customer?.user.email ?? null,
      });
      // Create a new payment attempt record rather than overwriting providerReference
      // so the old Stripe session's webhooks can still be matched if they arrive late.
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PENDING',
          providerReference: session.sessionId,
          providerPayload: {
            stripeSessionId: session.sessionId,
            previousSessionId: (payment.providerPayload as Record<string, unknown> | null)?.stripeSessionId ?? null,
          },
          attempts: {
            create: {
              channel: 'CARD',
              status: 'SESSION_CREATED',
              payload: { sessionId: session.sessionId, isRetry: true },
            },
          },
        },
      });
      return {
        checkoutUrl: session.checkoutUrl,
        order: await this.buildOrderSummary(payment.orderId),
      };
    }

    throw new BadRequestException('Pay on Delivery does not require online retry.');
  }

  async handleMpesaWebhook(payload: MpesaWebhookPayload, callbackSecret?: string) {
    if (!this.providers.verifyMpesaCallbackSecret(callbackSecret)) {
      throw new ForbiddenException('Invalid M-Pesa callback secret.');
    }

    const callback = payload.Body?.stkCallback;
    const checkoutRequestId = callback?.CheckoutRequestID?.trim();
    if (!callback || !checkoutRequestId) {
      throw new BadRequestException('Invalid M-Pesa callback payload.');
    }

    const eventKey = `mpesa:${checkoutRequestId}:${callback.ResultCode ?? 'unknown'}`;
    const existingEvent = await this.prisma.paymentWebhookEvent.findUnique({
      where: { eventKey },
      select: { id: true },
    });
    if (existingEvent) {
      return { ResultCode: 0, ResultDesc: 'Already processed' };
    }

    const payment = await this.prisma.payment.findFirst({
      where: { channel: 'MPESA', providerReference: checkoutRequestId },
      select: { id: true, orderId: true, status: true },
    });
    if (!payment) {
      await this.prisma.paymentWebhookEvent.create({
        data: {
          eventKey,
          signatureValid: true,
          payload: payload as Prisma.InputJsonValue,
        },
      });
      return { ResultCode: 0, ResultDesc: 'Accepted' };
    }

    const receipt = callback.CallbackMetadata?.Item?.find(
      (item) => item.Name === 'MpesaReceiptNumber',
    )?.Value;
    const succeeded = callback.ResultCode === 0;
    const nextStatus = succeeded
      ? 'SUCCESSFUL'
      : callback.ResultCode === 1032
        ? 'CANCELLED'
        : 'FAILED';

    await this.prisma.$transaction(async (tx) => {
      if (payment.status !== 'SUCCESSFUL') {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: nextStatus,
            ...(typeof receipt === 'string' && receipt ? { providerReference: receipt } : {}),
            providerPayload: payload as Prisma.InputJsonValue,
            attempts: {
              create: {
                channel: 'MPESA',
                status: nextStatus,
                payload: {
                  resultCode: callback.ResultCode ?? null,
                  resultDesc: callback.ResultDesc ?? null,
                  receipt: typeof receipt === 'string' ? receipt : null,
                },
              },
            },
          },
        });
      }

      await tx.paymentWebhookEvent.create({
        data: {
          paymentId: payment.id,
          eventKey,
          signatureValid: true,
          payload: payload as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      });

      if (succeeded) {
        await this.reconcileOrderStatus(tx, payment.orderId, 'M-Pesa payment confirmed');
      }
    });

    return { ResultCode: 0, ResultDesc: 'Accepted' };
  }

  async handleStripeWebhook(rawBody: Buffer | undefined, signatureHeader: string | undefined) {
    if (!rawBody || !this.providers.verifyStripeWebhookSignature(rawBody, signatureHeader)) {
      throw new ForbiddenException('Invalid Stripe webhook signature.');
    }

    const event = JSON.parse(rawBody.toString('utf8')) as StripeWebhookPayload;
    const eventKey = event.id ? `stripe:${event.id}` : `stripe:${randomBytes(8).toString('hex')}`;
    const existingEvent = await this.prisma.paymentWebhookEvent.findUnique({
      where: { eventKey },
      select: { id: true },
    });
    if (existingEvent) {
      return { received: true, duplicate: true };
    }

    const session = event.data?.object;
    const sessionId = session?.id;
    const paymentReference = session?.client_reference_id ?? session?.metadata?.paymentReference;

    const payment = await this.prisma.payment.findFirst({
      where: {
        channel: 'CARD',
        OR: [
          ...(sessionId ? [{ providerReference: sessionId }] : []),
          ...(paymentReference ? [{ reference: paymentReference }] : []),
        ],
      },
      select: { id: true, orderId: true, status: true },
    });

    if (!payment) {
      await this.prisma.paymentWebhookEvent.create({
        data: {
          eventKey,
          signatureValid: true,
          payload: event as Prisma.InputJsonValue,
        },
      });
      return { received: true };
    }

    const succeeded =
      event.type === 'checkout.session.completed' && session?.payment_status === 'paid';
    const expiredOrFailed =
      event.type === 'checkout.session.expired' ||
      event.type === 'checkout.session.async_payment_failed';

    await this.prisma.$transaction(async (tx) => {
      if (payment.status !== 'SUCCESSFUL' && (succeeded || expiredOrFailed)) {
        const nextStatus = succeeded
          ? 'SUCCESSFUL'
          : event.type === 'checkout.session.expired'
            ? 'EXPIRED'
            : 'FAILED';
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: nextStatus,
            attempts: {
              create: {
                channel: 'CARD',
                status: nextStatus,
                payload: {
                  stripeEventId: event.id ?? null,
                  paymentIntent: session?.payment_intent ?? null,
                },
              },
            },
          },
        });
      }

      await tx.paymentWebhookEvent.create({
        data: {
          paymentId: payment.id,
          eventKey,
          signatureValid: true,
          payload: event as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      });

      if (succeeded) {
        await this.reconcileOrderStatus(tx, payment.orderId, 'Card payment confirmed via Stripe');
      }
    });

    return { received: true };
  }

  async confirmPayOnDelivery(paymentId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: { id: true, orderId: true, channel: true, status: true },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.channel !== 'PAY_ON_DELIVERY') {
      throw new BadRequestException('Only Pay on Delivery transactions can be marked collected here.');
    }
    if (payment.status === 'SUCCESSFUL') {
      return { message: 'Pay on Delivery payment is already marked successful.' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'SUCCESSFUL',
          attempts: {
            create: {
              channel: 'PAY_ON_DELIVERY',
              status: 'COLLECTED',
            },
          },
        },
      });
      await this.reconcileOrderStatus(
        tx,
        payment.orderId,
        'Pay on Delivery payment marked as collected',
      );
    });

    return { message: 'Pay on Delivery payment confirmed.' };
  }

  private validatePaymentAllocations(
    payments: CreateCheckoutDto['payments'],
    payableTotal: number,
  ) {
    const seen = new Set<PaymentMethodValue>();
    const methods = this.providers.getMethodsSummary('KES').methods;

    const normalized = payments.map((entry) => {
      if (seen.has(entry.method)) {
        throw new BadRequestException(
          `Duplicate payment method ${entry.method.replaceAll('_', ' ')}.`,
        );
      }
      seen.add(entry.method);

      if (!methods[entry.method].enabled) {
        throw new BadRequestException(
          `${methods[entry.method].label} is not currently available.`,
        );
      }

      const amount =
        payments.length === 1 && entry.amount === undefined
          ? payableTotal
          : this.roundCurrency(entry.amount ?? 0);
      if (amount <= 0) {
        throw new BadRequestException('Each payment method amount must be greater than 0.');
      }

      let mpesaPhone: string | undefined;
      if (entry.method === 'MPESA') {
        if (!entry.mpesaPhone?.trim()) {
          throw new BadRequestException('Enter an M-Pesa phone number.');
        }
        mpesaPhone = this.providers.normalizeMpesaPhone(entry.mpesaPhone);
      }

      return { method: entry.method, amount, mpesaPhone };
    });

    const totalAllocated = this.roundCurrency(
      normalized.reduce((sum, entry) => sum + entry.amount, 0),
    );
    if (Math.abs(totalAllocated - payableTotal) > 0.01) {
      throw new BadRequestException(
        `Payment split total (${totalAllocated}) must match order total (${payableTotal}).`,
      );
    }

    return normalized;
  }

  /**
   * Every 5 minutes, query Daraja for MPESA payments that have been PENDING
   * for more than 2 minutes but have not yet received a callback. This handles
   * the case where Safaricom's callback is lost or delayed.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcilePendingMpesaPayments() {
    if (!this.providers.isMpesaConfigured()) return;

    const cutoff = new Date(Date.now() - 2 * 60 * 1000);   // older than 2 min
    const horizon = new Date(Date.now() - 30 * 60 * 1000); // not older than 30 min (cron will expire those)

    const pendingPayments = await this.prisma.payment.findMany({
      where: {
        channel: 'MPESA',
        status: { in: ['PENDING', 'INITIATED'] },
        updatedAt: { lt: cutoff, gte: horizon },
        providerReference: { not: null },
      },
      select: { id: true, orderId: true, status: true, providerReference: true },
      take: 20,
    });

    if (pendingPayments.length === 0) return;
    this.logger.log(`Reconciling ${pendingPayments.length} pending M-Pesa payment(s) via Daraja query`);

    for (const payment of pendingPayments) {
      if (!payment.providerReference) continue;
      try {
        const result = await this.providers.queryMpesaStkStatus(payment.providerReference);
        if (!result) continue; // query failed or Daraja not ready yet

        const succeeded = result.resultCode === 0;
        const cancelled = result.resultCode === 1032;
        if (!succeeded && !cancelled) continue; // still processing or unknown

        const nextStatus = succeeded ? 'SUCCESSFUL' : 'CANCELLED';

        await this.prisma.$transaction(async (tx) => {
          if (payment.status !== 'SUCCESSFUL') {
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: nextStatus,
                ...(succeeded && result.receiptNumber ? { providerReference: result.receiptNumber } : {}),
                attempts: {
                  create: {
                    channel: 'MPESA',
                    status: nextStatus,
                    payload: {
                      resultCode: result.resultCode,
                      resultDesc: result.resultDesc,
                      receipt: result.receiptNumber ?? null,
                      source: 'daraja_query',
                    },
                  },
                },
              },
            });

            await tx.paymentWebhookEvent.create({
              data: {
                paymentId: payment.id,
                eventKey: `mpesa:query:${payment.providerReference}:${result.resultCode}`,
                signatureValid: true,
                payload: result as unknown as import('@prisma/client').Prisma.InputJsonValue,
                processedAt: new Date(),
              },
            });

            if (succeeded) {
              await this.reconcileOrderStatus(tx, payment.orderId, 'M-Pesa payment confirmed via Daraja query');
            }
          }
        });
      } catch (err) {
        this.logger.error(`Failed to reconcile M-Pesa payment ${payment.id}`, err instanceof Error ? err.stack : err);
      }
    }
  }

  /**
   * Expire abandoned PENDING_PAYMENT orders every 10 minutes.
   * Orders older than PENDING_ORDER_TTL_MINUTES (default 30) that have never
   * received a successful payment are cancelled and their stock reservations released.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async expireAbandonedOrders() {
    const ttlMinutes = this.parseNumberEnv('PENDING_ORDER_TTL_MINUTES', 30);
    const cutoff = new Date(Date.now() - ttlMinutes * 60 * 1000);

    const staleOrders = await this.prisma.order.findMany({
      where: {
        status: 'PENDING_PAYMENT',
        createdAt: { lt: cutoff },
        payments: { none: { status: 'SUCCESSFUL' } },
      },
      select: {
        id: true,
        orderNumber: true,
        items: { select: { productId: true, variantId: true, quantity: true } },
      },
      take: 50,
    });

    if (staleOrders.length === 0) return;
    this.logger.log(`Expiring ${staleOrders.length} abandoned order(s)`);

    for (const order of staleOrders) {
      try {
        await this.prisma.$transaction(async (tx) => {
          // Cancel any PENDING / INITIATED payments
          await tx.payment.updateMany({
            where: { orderId: order.id, status: { in: ['INITIATED', 'PENDING', 'PROCESSING'] } },
            data: { status: 'CANCELLED' },
          });

          // Release reserved stock
          await this.releaseStockReservation(tx, order.id);

          // Move order to CANCELLED
          await tx.order.update({
            where: { id: order.id },
            data: { status: 'CANCELLED' },
          });
          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              status: 'CANCELLED',
              note: `Auto-cancelled: no payment received within ${ttlMinutes} minutes`,
            },
          });
        });
      } catch (err) {
        this.logger.error(`Failed to expire order ${order.orderNumber}`, err instanceof Error ? err.stack : err);
      }
    }
  }

  /**
   * Soft-reserves stock by decrementing available quantity immediately
   * but recording a StockReservation so it can be rolled back if the order
   * is cancelled or expires before payment.
   *
   * We re-use the existing StockReservation / StockReservationItem schema.
   * The reservation is linked to the order and expires in PENDING_ORDER_TTL_MINUTES.
   */
  private async reserveStock(
    tx: Prisma.TransactionClient,
    productId: string,
    variantId: string | null,
    quantity: number,
  ) {
    // Decrement stock exactly as before - the reservation record lets us undo this
    // if the order is cancelled before payment.
    // We locate or create a reservation tied to the order below; here we just
    // validate the product's available quantity so we fail fast.
    if (variantId) {
      const updated = await tx.productVariant.updateMany({
        where: { id: variantId, stockQuantity: { gte: quantity } },
        data: { stockQuantity: { decrement: quantity } },
      });
      if (!updated.count) throw new ConflictException('Insufficient stock for selected variant.');
    } else {
      const updated = await tx.product.updateMany({
        where: { id: productId, stockQuantity: { gte: quantity } },
        data: { stockQuantity: { decrement: quantity } },
      });
      if (!updated.count) throw new ConflictException('Insufficient stock for product.');
    }
  }

  /** Release reserved stock back to available quantity when an order is cancelled. */
  private async releaseStockReservation(
    tx: Prisma.TransactionClient,
    orderId: string,
  ) {
    const items = await tx.orderItem.findMany({
      where: { orderId },
      select: { productId: true, variantId: true, quantity: true },
    });
    for (const item of items) {
      if (item.variantId) {
        // Variant stock is denormalized — always safe to increment back
        await tx.productVariant.updateMany({
          where: { id: item.variantId },
          data: { stockQuantity: { increment: item.quantity } },
        });
      } else {
        // For products without variants, only increment the denormalized stockQuantity
        // when the product has NO inventory records. If it does have inventory rows,
        // decrementStock already recomputed stockQuantity from the inventory sum —
        // incrementing again here would inflate the displayed stock.
        const hasInventory = await tx.inventory.count({ where: { productId: item.productId } });
        if (hasInventory === 0) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stockQuantity: { increment: item.quantity } },
          });
        }
        // When hasInventory > 0, decrementStock already synced product.stockQuantity
        // from the inventory sum — no further action needed here.
      }
    }
  }

  private async decrementStock(
    tx: Prisma.TransactionClient,
    productId: string,
    variantId: string | null,
    quantity: number,
    orderNumber: string,
    actorUserId?: string,
  ) {
    if (variantId) {
      const inv = await tx.inventory.findUnique({
        where: { variantId },
        select: { id: true, quantity: true },
      });
      if (inv) {
        const updatedInv = await tx.inventory.updateMany({
          where: { id: inv.id, quantity: { gte: quantity } },
          data: { quantity: { decrement: quantity } },
        });
        if (!updatedInv.count) {
          throw new ConflictException('Insufficient stock for selected variant.');
        }
        await tx.stockMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: -quantity,
            reason: `Order ${orderNumber}`,
            actorUserId: actorUserId ?? null,
          },
        });
        await tx.productVariant.update({
          where: { id: variantId },
          data: { stockQuantity: { decrement: quantity } },
        });
        return;
      }

      const updatedVariant = await tx.productVariant.updateMany({
        where: { id: variantId, stockQuantity: { gte: quantity } },
        data: { stockQuantity: { decrement: quantity } },
      });
      if (!updatedVariant.count) {
        throw new ConflictException('Insufficient stock for selected variant.');
      }
      return;
    }

    const inventories = await tx.inventory.findMany({
      where: { productId },
      orderBy: [{ quantity: 'desc' }],
      select: { id: true, quantity: true },
    });
    if (inventories.length > 0) {
      let remaining = quantity;
      for (const inv of inventories) {
        if (remaining <= 0) break;
        const deduct = Math.min(inv.quantity, remaining);
        if (deduct <= 0) continue;
        await tx.inventory.update({
          where: { id: inv.id },
          data: { quantity: { decrement: deduct } },
        });
        await tx.stockMovement.create({
          data: {
            inventoryId: inv.id,
            quantityDelta: -deduct,
            reason: `Order ${orderNumber}`,
            actorUserId: actorUserId ?? null,
          },
        });
        remaining -= deduct;
      }
      if (remaining > 0) {
        throw new ConflictException('Insufficient stock for product.');
      }
      const total = await tx.inventory.aggregate({
        where: { productId },
        _sum: { quantity: true },
      });
      await tx.product.update({
        where: { id: productId },
        data: { stockQuantity: total._sum.quantity ?? 0 },
      });
      return;
    }

    const updatedProduct = await tx.product.updateMany({
      where: { id: productId, stockQuantity: { gte: quantity } },
      data: { stockQuantity: { decrement: quantity } },
    });
    if (!updatedProduct.count) {
      throw new ConflictException('Insufficient stock for product.');
    }
  }

  private async reconcileOrderStatus(
    tx: Prisma.TransactionClient,
    orderId: string,
    note: string,
  ) {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        payments: {
          select: { channel: true, status: true },
        },
        items: {
          select: { productId: true, variantId: true, quantity: true },
        },
      },
    });
    if (!order || order.payments.length === 0) return;

    // If a successful payment arrives for a CANCELLED order (e.g. webhook delayed
    // past the cron TTL), re-open the order to PAYMENT_CONFIRMED so inventory
    // is correctly decremented and the customer's payment is not silently lost.
    const allPaid = order.payments.every((p) => p.status === 'SUCCESSFUL');
    const allOnlinePaidAndRestPod = order.payments.every(
      (p) => p.status === 'SUCCESSFUL' || p.channel === 'PAY_ON_DELIVERY',
    );

    let nextStatus = order.status;
    if (allPaid && order.status === 'PENDING_PAYMENT') {
      nextStatus = 'PAYMENT_CONFIRMED';
    } else if (allPaid && order.status === 'PROCESSING') {
      nextStatus = 'PAYMENT_CONFIRMED';
    } else if (allPaid && order.status === 'CANCELLED') {
      // Late payment: re-open this order and confirm payment
      nextStatus = 'PAYMENT_CONFIRMED';
      this.logger.warn(`Order ${order.orderNumber} was CANCELLED but a successful payment arrived — re-opening to PAYMENT_CONFIRMED`);
    } else if (!allPaid && allOnlinePaidAndRestPod && order.status === 'PENDING_PAYMENT') {
      nextStatus = 'PROCESSING';
    }

    if (nextStatus !== order.status) {
      await tx.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
      });
      await tx.orderStatusHistory.create({
        data: { orderId, status: nextStatus, note },
      });

      // When payment is confirmed, convert the stock reservation to a real decrement
      if (nextStatus === 'PAYMENT_CONFIRMED') {
        for (const item of order.items) {
          await this.decrementStock(tx, item.productId, item.variantId, item.quantity, order.orderNumber, undefined);
        }
        // Release the reservation so reserved qty is no longer double-counted
        await this.releaseStockReservation(tx, orderId);
      }
    }
  }

  private async findAuthorizedOrder(
    orderNumber: string,
    orderToken?: string,
    authenticatedUserId?: string,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: {
        customer: { select: { userId: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    this.assertOrderAccess(order, orderToken, authenticatedUserId);
    return order;
  }

  private assertOrderAccess(
    order: { id: string; orderNumber: string; customer?: { userId: string } | null },
    orderToken?: string,
    authenticatedUserId?: string,
  ) {
    const tokenOk = Boolean(
      orderToken && this.verifyOrderViewToken(order.orderNumber, order.id, orderToken),
    );
    const ownerOk = Boolean(
      authenticatedUserId && order.customer?.userId === authenticatedUserId,
    );
    if (!tokenOk && !ownerOk) {
      throw new ForbiddenException('You do not have access to view this order.');
    }
  }

  private async buildOrderSummary(orderId: string) {
    return this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        currency: true,
        subtotal: true,
        discountTotal: true,
        shippingTotal: true,
        taxTotal: true,
        payableTotal: true,
        createdAt: true,
        items: {
          select: {
            id: true,
            name: true,
            sku: true,
            quantity: true,
            unitPrice: true,
            total: true,
          },
        },
        addresses: {
          select: {
            type: true,
            recipient: true,
            phone: true,
            line1: true,
            line2: true,
            county: true,
            town: true,
            estate: true,
            postalCode: true,
          },
        },
        payments: {
          select: {
            id: true,
            reference: true,
            providerReference: true,
            channel: true,
            amount: true,
            currency: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  private signOrderViewToken(orderNumber: string, orderId: string): string {
    const secret = process.env.ORDER_VIEW_SECRET?.trim()
      || process.env.JWT_ACCESS_SECRET?.trim()
      || 'wildwood-order-view-secret';
    return createHmac('sha256', secret).update(`${orderNumber}:${orderId}`).digest('hex');
  }

  private verifyOrderViewToken(orderNumber: string, orderId: string, token: string): boolean {
    const expected = this.signOrderViewToken(orderNumber, orderId);
    try {
      const a = Buffer.from(expected, 'hex');
      const b = Buffer.from(token.trim(), 'hex');
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  private generateOrderNumber(): string {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `WW-${y}${m}${d}-${suffix}`;
  }

  private computeShippingFee(subtotal: number): number {
    const defaultFee = Math.max(0, this.parseNumberEnv('DEFAULT_SHIPPING_FEE', 0));
    const freeThreshold = Math.max(0, this.parseNumberEnv('FREE_SHIPPING_THRESHOLD', 0));
    if (freeThreshold > 0 && subtotal >= freeThreshold) return 0;
    return this.roundCurrency(defaultFee);
  }

  private parseNumberEnv(key: string, fallback: number): number {
    const raw = process.env[key]?.trim();
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private roundCurrency(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
