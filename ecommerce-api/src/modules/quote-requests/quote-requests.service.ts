import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  CreateQuoteRequestDto,
  UpdateQuoteRequestDto,
} from './dto/create-quote-request.dto.js';
import { EmailService } from '../../common/email.service.js';

@Injectable()
export class QuoteRequestsService {
  private readonly logger = new Logger(QuoteRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async create(dto: CreateQuoteRequestDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, status: 'ACTIVE', deletedAt: null },
      select: { name: true, sku: true, slug: true },
    });
    if (!product) throw new NotFoundException('Product is not available.');

    const customerName  = dto.customerName.trim().replace(/[\r\n]+/g, ' ');
    const customerEmail = dto.customerEmail.trim().toLowerCase();
    const productName   = product.name.replace(/[\r\n]+/g, ' ').trim();
    const customerPhone = dto.customerPhone?.trim() || null;
    const message       = dto.message?.trim() || null;

    if (customerName.length < 2) {
      throw new BadRequestException('Enter your name to request a quote.');
    }

    // Persist to dedicated QuoteRequest table
    const quoteRequest = await this.prisma.quoteRequest.create({
      data: {
        productId:     dto.productId,
        customerName,
        customerEmail,
        customerPhone,
        quantity:      dto.quantity,
        message,
        status:        'PENDING',
      },
    });

    const frontendUrl = process.env.FRONTEND_URL?.trim() || 'http://localhost:3000';

    // ── Notify the store ────────────────────────────────────────────────────
    const notifyTo = await this.resolveNotifyAddress();

    if (!notifyTo) {
      this.logger.warn(
        `Quote #${quoteRequest.id} from ${customerName} for "${productName}" — no store contactEmail set and STORE_NOTIFY_EMAIL not configured. Request saved.`,
      );
    } else if (!this.emailService.isConfigured()) {
      this.logger.warn(
        `Quote #${quoteRequest.id} from ${customerName} for "${productName}" — SMTP not configured. Request saved, email not sent to ${notifyTo}.`,
      );
    } else {
      const adminUrl = `${frontendUrl}/admin/quote-requests`;
      await this.emailService.sendMail({
        to: notifyTo,
        subject: `New quote request: ${productName}`,
        text: [
          `A new quote request was received.`,
          ``,
          `Product:  ${productName}`,
          `SKU:      ${product.sku}`,
          `Qty:      ${dto.quantity}`,
          ``,
          `Customer: ${customerName}`,
          `Email:    ${customerEmail}`,
          `Phone:    ${customerPhone ?? 'Not provided'}`,
          ``,
          `Message:`,
          message ?? 'None provided',
          ``,
          `Review all quotes: ${adminUrl}`,
        ].join('\n'),
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#172117">
            <h2 style="color:#173f35">New quote request</h2>
            <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
              <tr><td style="padding:6px 0;color:#718071;width:110px">Product</td><td style="padding:6px 0;font-weight:bold">${productName}</td></tr>
              <tr><td style="padding:6px 0;color:#718071">SKU</td><td style="padding:6px 0">${product.sku}</td></tr>
              <tr><td style="padding:6px 0;color:#718071">Quantity</td><td style="padding:6px 0;font-weight:bold">${dto.quantity}</td></tr>
              <tr><td colspan="2" style="padding:12px 0 4px;border-top:1px solid #eee"></td></tr>
              <tr><td style="padding:6px 0;color:#718071">Customer</td><td style="padding:6px 0">${customerName}</td></tr>
              <tr><td style="padding:6px 0;color:#718071">Email</td><td style="padding:6px 0"><a href="mailto:${customerEmail}" style="color:#173f35">${customerEmail}</a></td></tr>
              ${customerPhone ? `<tr><td style="padding:6px 0;color:#718071">Phone</td><td style="padding:6px 0">${customerPhone}</td></tr>` : ''}
              ${message ? `<tr><td style="padding:6px 0;color:#718071;vertical-align:top">Message</td><td style="padding:6px 0;white-space:pre-line">${message}</td></tr>` : ''}
            </table>
            <a href="${adminUrl}" style="display:inline-block;margin-top:16px;background:#173f35;color:#fff;padding:10px 20px;border-radius:999px;text-decoration:none;font-size:13px;font-weight:bold">
              View in admin panel
            </a>
          </div>`,
      });
    }

    // ── Acknowledge the customer ─────────────────────────────────────────────
    if (this.emailService.isConfigured()) {
      await this.emailService.sendMail({
        to: customerEmail,
        subject: `We received your quote request — ${productName}`,
        text: [
          `Hi ${customerName},`,
          ``,
          `Thank you for your interest in ${productName} (SKU: ${product.sku}).`,
          ``,
          `We've received your request for ${dto.quantity} unit${dto.quantity !== 1 ? 's' : ''} and will follow up at this address as soon as possible.`,
          message ? `\nYour message: ${message}` : '',
          ``,
          `Reference: ${quoteRequest.id}`,
          ``,
          `— Wildwood`,
        ].filter((l) => l !== '').join('\n'),
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#172117">
            <h2 style="color:#173f35">Quote request received</h2>
            <p>Hi ${customerName},</p>
            <p>Thank you for your interest in <strong>${productName}</strong> (SKU: ${product.sku}).</p>
            <p>We've received your request for <strong>${dto.quantity} unit${dto.quantity !== 1 ? 's' : ''}</strong> and will follow up at this email address as soon as possible.</p>
            ${message ? `<blockquote style="border-left:3px solid #c9ddca;margin:16px 0;padding:8px 16px;color:#536154"><em>${message}</em></blockquote>` : ''}
            <p style="color:#718071;font-size:12px;margin-top:24px">Reference: ${quoteRequest.id}</p>
          </div>`,
      });
    }

    return { message: 'Your quote request has been received.' };
  }

  /** Admin: list quote requests with optional search, status filter and pagination. */
  async findAll(query?: string, status?: string, take?: number, skip?: number) {
    const validStatuses = ['PENDING', 'REPLIED', 'CLOSED'];
    const resolvedStatus = status && validStatuses.includes(status) ? status : undefined;
    const limitedTake = Math.min(take ?? 50, 200);
    const resolvedSkip = skip ?? 0;
    const term = query?.trim();

    const [items, total] = await Promise.all([
      this.prisma.quoteRequest.findMany({
        where: {
          ...(resolvedStatus ? { status: resolvedStatus } : {}),
          ...(term
            ? {
                OR: [
                  { customerName: { contains: term, mode: 'insensitive' } },
                  { customerEmail: { contains: term, mode: 'insensitive' } },
                  { customerPhone: { contains: term, mode: 'insensitive' } },
                  { product: { is: { name: { contains: term, mode: 'insensitive' } } } },
                  { product: { is: { sku: { contains: term, mode: 'insensitive' } } } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limitedTake,
        skip: resolvedSkip,
        include: {
          product: {
            select: {
              name: true,
              sku: true,
              slug: true,
              images: {
                take: 1,
                orderBy: { sortOrder: 'asc' },
                select: { url: true, altText: true },
              },
            },
          },
        },
      }),
      this.prisma.quoteRequest.count({
        where: {
          ...(resolvedStatus ? { status: resolvedStatus } : {}),
          ...(term
            ? {
                OR: [
                  { customerName: { contains: term, mode: 'insensitive' } },
                  { customerEmail: { contains: term, mode: 'insensitive' } },
                  { customerPhone: { contains: term, mode: 'insensitive' } },
                  { product: { is: { name: { contains: term, mode: 'insensitive' } } } },
                  { product: { is: { sku: { contains: term, mode: 'insensitive' } } } },
                ],
              }
            : {}),
        },
      }),
    ]);

    return { items, total, take: limitedTake, skip: resolvedSkip };
  }

  /** Admin: update status or add an internal note. */
  async update(id: string, dto: UpdateQuoteRequestDto) {
    const existing = await this.prisma.quoteRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Quote request not found.');

    if (dto.status && !['PENDING', 'REPLIED', 'CLOSED'].includes(dto.status)) {
      throw new BadRequestException('Invalid status value.');
    }

    return this.prisma.quoteRequest.update({
      where: { id },
      data: {
        ...(dto.status    ? { status: dto.status, ...(dto.status === 'REPLIED' ? { repliedAt: new Date() } : {}) } : {}),
        ...(dto.adminNote !== undefined ? { adminNote: dto.adminNote.trim() || null } : {}),
      },
    });
  }

  /** Admin: delete a quote request. */
  async remove(id: string) {
    const existing = await this.prisma.quoteRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Quote request not found.');
    await this.prisma.quoteRequest.delete({ where: { id } });
    return { id };
  }

  /**
   * Determine where store notifications go.
   * Priority: STORE_NOTIFY_EMAIL env var → contactEmail StoreSetting → null.
   */
  private async resolveNotifyAddress(): Promise<string | null> {
    const envEmail = process.env.STORE_NOTIFY_EMAIL?.trim();
    if (envEmail) return envEmail;
    const setting = await this.prisma.storeSetting.findUnique({
      where: { key: 'contactEmail' },
      select: { value: true },
    });
    return setting?.value?.trim() || null;
  }
}
