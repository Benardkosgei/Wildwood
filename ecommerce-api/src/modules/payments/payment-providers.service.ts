import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type MpesaStkPushResult = {
  simulated: boolean;
  checkoutRequestId: string;
  merchantRequestId: string;
  customerMessage: string;
};

export type StripeCheckoutResult = {
  simulated: boolean;
  sessionId: string;
  checkoutUrl: string | null;
};

@Injectable()
export class PaymentProvidersService {
  private readonly logger = new Logger(PaymentProvidersService.name);

  isSimulationAllowed() {
    return (
      process.env.NODE_ENV !== 'production' &&
      process.env.PAYMENT_SIMULATION_MODE?.trim().toLowerCase() === 'true'
    );
  }

  isPayOnDeliveryEnabled() {
    return process.env.PAY_ON_DELIVERY_ENABLED?.trim().toLowerCase() !== 'false';
  }

  isMpesaConfigured() {
    return Boolean(
      process.env.MPESA_CONSUMER_KEY?.trim() &&
        process.env.MPESA_CONSUMER_SECRET?.trim() &&
        process.env.MPESA_SHORTCODE?.trim() &&
        process.env.MPESA_PASSKEY?.trim() &&
        process.env.MPESA_CALLBACK_URL?.trim(),
    );
  }

  isStripeConfigured() {
    return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  }

  getMethodsSummary(currency: string) {
    const simulation = this.isSimulationAllowed();
    const mpesaLive = this.isMpesaConfigured();
    const stripeLive = this.isStripeConfigured();
    const mpesaEnv = process.env.MPESA_ENV?.trim().toLowerCase() === 'production' ? 'live' : 'sandbox';

    return {
      currency,
      allowMultipleMethods: true,
      simulationMode: simulation,
      methods: {
        MPESA: {
          enabled: mpesaLive || simulation,
          mode: mpesaLive ? mpesaEnv : 'simulated',
          label: 'M-Pesa (STK Push)',
        },
        CARD: {
          enabled: stripeLive || simulation,
          provider: 'stripe',
          mode: stripeLive ? 'live' : 'simulated',
          label: 'Card (Visa / Mastercard)',
        },
        PAY_ON_DELIVERY: {
          enabled: this.isPayOnDeliveryEnabled(),
          mode: 'offline',
          label: 'Pay on Delivery',
        },
      },
    };
  }

  normalizeMpesaPhone(rawPhone: string): string {
    const digits = rawPhone.replace(/[\s\-()]/g, '').replace(/^\+/, '');
    let normalized = digits;
    if (/^0[17]\d{8}$/.test(digits)) {
      normalized = `254${digits.slice(1)}`;
    } else if (/^[17]\d{8}$/.test(digits)) {
      normalized = `254${digits}`;
    }

    if (!/^254[17]\d{8}$/.test(normalized)) {
      throw new BadRequestException(
        'Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678).',
      );
    }
    return normalized;
  }

  async initiateMpesaStkPush(input: {
    paymentReference: string;
    amount: number;
    phoneNumber: string;
    accountReference: string;
    description: string;
  }): Promise<MpesaStkPushResult> {
    const normalizedPhone = this.normalizeMpesaPhone(input.phoneNumber);

    if (!this.isMpesaConfigured()) {
      if (!this.isSimulationAllowed()) {
        throw new ServiceUnavailableException(
          'M-Pesa is not configured yet. Choose another payment method.',
        );
      }
      const suffix = randomBytes(6).toString('hex').toUpperCase();
      return {
        simulated: true,
        checkoutRequestId: `SIM-WS-${suffix}`,
        merchantRequestId: `SIM-MR-${suffix}`,
        customerMessage: `Simulated STK Push queued for ${normalizedPhone}. Confirm payment below to complete your order.`,
      };
    }

    const consumerKey = process.env.MPESA_CONSUMER_KEY!.trim();
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET!.trim();
    const shortcode = process.env.MPESA_SHORTCODE!.trim();
    const passkey = process.env.MPESA_PASSKEY!.trim();
    const callbackUrl = this.buildMpesaCallbackUrl();
    const baseUrl =
      process.env.MPESA_ENV?.trim().toLowerCase() === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';

    const authToken = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const oauthResponse = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${authToken}` },
      },
    );
    if (!oauthResponse.ok) {
      const body = await oauthResponse.text();
      this.logger.error(`M-Pesa OAuth failed (${oauthResponse.status}): ${body}`);
      throw new ServiceUnavailableException('Unable to connect to M-Pesa right now.');
    }
    const oauthData = (await oauthResponse.json()) as { access_token?: string };
    if (!oauthData.access_token) {
      throw new ServiceUnavailableException('M-Pesa access token was not returned.');
    }

    const timestamp = this.mpesaTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
    const stkPayload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.max(1, Math.ceil(input.amount)),
      PartyA: normalizedPhone,
      PartyB: shortcode,
      PhoneNumber: normalizedPhone,
      CallBackURL: callbackUrl,
      AccountReference: input.accountReference.slice(0, 12),
      TransactionDesc: input.description.slice(0, 20),
    };

    const stkResponse = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${oauthData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(stkPayload),
    });

    const stkData = (await stkResponse.json()) as {
      ResponseCode?: string;
      CheckoutRequestID?: string;
      MerchantRequestID?: string;
      CustomerMessage?: string;
      errorMessage?: string;
    };

    if (!stkResponse.ok || stkData.ResponseCode !== '0' || !stkData.CheckoutRequestID) {
      this.logger.error(`M-Pesa STK Push rejected: ${JSON.stringify(stkData)}`);
      throw new BadRequestException(
        stkData.errorMessage || 'M-Pesa could not send the payment prompt to that number.',
      );
    }

    return {
      simulated: false,
      checkoutRequestId: stkData.CheckoutRequestID,
      merchantRequestId: stkData.MerchantRequestID ?? '',
      customerMessage:
        stkData.CustomerMessage ||
        `M-Pesa prompt sent to ${normalizedPhone}. Enter your M-Pesa PIN to complete payment.`,
    };
  }

  async createStripeCheckoutSession(input: {
    orderNumber: string;
    orderToken: string;
    paymentReference: string;
    amount: number;
    currency: string;
    customerEmail?: string | null;
  }): Promise<StripeCheckoutResult> {
    if (!this.isStripeConfigured()) {
      if (!this.isSimulationAllowed()) {
        throw new ServiceUnavailableException(
          'Card payments are not configured yet. Choose another payment method.',
        );
      }
      return {
        simulated: true,
        sessionId: `cs_sim_${randomBytes(10).toString('hex')}`,
        checkoutUrl: null,
      };
    }

    const secretKey = process.env.STRIPE_SECRET_KEY!.trim();
    const frontendUrl = this.frontendBaseUrl();
    const successBase = (process.env.STRIPE_SUCCESS_URL?.trim() || `${frontendUrl}/checkout/success`).replace(
      /\/$/,
      '',
    );
    const cancelBase = (process.env.STRIPE_CANCEL_URL?.trim() || `${frontendUrl}/checkout/cancel`).replace(
      /\/$/,
      '',
    );

    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('payment_method_types[0]', 'card');
    params.set('client_reference_id', input.paymentReference);
    params.set('metadata[orderNumber]', input.orderNumber);
    params.set('metadata[paymentReference]', input.paymentReference);
    params.set(
      'success_url',
      `${successBase}?order=${encodeURIComponent(input.orderNumber)}&token=${encodeURIComponent(input.orderToken)}&session_id={CHECKOUT_SESSION_ID}`,
    );
    params.set(
      'cancel_url',
      `${cancelBase}?order=${encodeURIComponent(input.orderNumber)}&token=${encodeURIComponent(input.orderToken)}`,
    );
    if (input.customerEmail) {
      params.set('customer_email', input.customerEmail);
    }
    params.set('line_items[0][price_data][currency]', input.currency.toLowerCase());
    params.set('line_items[0][price_data][unit_amount]', String(Math.round(input.amount * 100)));
    params.set(
      'line_items[0][price_data][product_data][name]',
      `Wildwood Order ${input.orderNumber}`,
    );
    params.set('line_items[0][quantity]', '1');

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = (await response.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!response.ok || !data.id || !data.url) {
      this.logger.error(`Stripe session creation failed: ${JSON.stringify(data)}`);
      throw new ServiceUnavailableException(
        data.error?.message || 'Unable to start card checkout right now.',
      );
    }

    return {
      simulated: false,
      sessionId: data.id,
      checkoutUrl: data.url,
    };
  }

  async retrieveStripeSession(sessionId: string) {
    if (!this.isStripeConfigured()) return null;
    const secretKey = process.env.STRIPE_SECRET_KEY!.trim();
    const response = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
    );
    if (!response.ok) return null;
    return (await response.json()) as {
      id: string;
      payment_status?: string;
      status?: string;
      client_reference_id?: string | null;
      payment_intent?: string | null;
      metadata?: Record<string, string>;
    };
  }

  verifyStripeWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret || !signatureHeader) return false;

    const parts = signatureHeader.split(',').map((part) => part.trim());
    const timestampPart = parts.find((part) => part.startsWith('t='));
    const signatures = parts
      .filter((part) => part.startsWith('v1='))
      .map((part) => part.slice(3));

    if (!timestampPart || signatures.length === 0) return false;
    const timestamp = Number(timestampPart.slice(2));
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) {
      return false;
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const expected = createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
    const expectedBuffer = Buffer.from(expected, 'hex');

    return signatures.some((sig) => {
      try {
        const sigBuffer = Buffer.from(sig, 'hex');
        return sigBuffer.length === expectedBuffer.length && timingSafeEqual(sigBuffer, expectedBuffer);
      } catch {
        return false;
      }
    });
  }

  verifyMpesaCallbackSecret(secretFromRequest: string | undefined): boolean {
    const configured = process.env.MPESA_CALLBACK_SECRET?.trim();
    if (!configured) return true;
    if (!secretFromRequest) return false;
    const expected = Buffer.from(configured, 'utf8');
    const actual = Buffer.from(secretFromRequest, 'utf8');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private buildMpesaCallbackUrl(): string {
    const base = process.env.MPESA_CALLBACK_URL!.trim();
    const secret = process.env.MPESA_CALLBACK_SECRET?.trim();
    if (!secret) return base;
    const url = new URL(base);
    url.searchParams.set('secret', secret);
    return url.toString();
  }

  private frontendBaseUrl(): string {
    const configured = process.env.FRONTEND_URL?.trim();
    if (configured) return configured.replace(/\/$/, '');
    const firstOrigin = process.env.CORS_ORIGINS?.split(',')[0]?.trim();
    return (firstOrigin || 'http://localhost:3000').replace(/\/$/, '');
  }

  private mpesaTimestamp(date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return [
      date.getUTCFullYear(),
      pad(date.getUTCMonth() + 1),
      pad(date.getUTCDate()),
      pad(date.getUTCHours()),
      pad(date.getUTCMinutes()),
      pad(date.getUTCSeconds()),
    ].join('');
  }
}
