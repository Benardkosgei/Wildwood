import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateQuoteRequestDto } from './dto/create-quote-request.dto.js';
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
    if (!product) throw new NotFoundException('Product is not available');
    if (dto.customerName.trim().length < 2) {
      throw new BadRequestException('Enter your name to request a quote.');
    }

    const customerName = dto.customerName.trim().replace(/[\r\n]+/g, ' ');
    const productName = product.name.replace(/[\r\n]+/g, ' ').trim();

    // Persist the quote request as an audit log entry so it's never lost.
    await this.prisma.auditLog.create({
      data: {
        action: 'QUOTE_REQUEST',
        entityType: 'Product',
        entityId: dto.productId,
        metadata: {
          productName,
          productSku: product.sku,
          customerName,
          customerEmail: dto.customerEmail.trim(),
          customerPhone: dto.customerPhone?.trim() ?? null,
          quantity: dto.quantity,
          message: dto.message?.trim() ?? null,
        },
      },
    });

    // Attempt email delivery — but don't fail the request if SMTP is not configured.
    const contactEmail = await this.prisma.storeSetting.findUnique({
      where: { key: 'contactEmail' },
      select: { value: true },
    });

    if (contactEmail?.value?.trim()) {
      if (!this.emailService.isConfigured()) {
        this.logger.warn(
          `Quote request from ${customerName} (${dto.customerEmail}) for ${productName} — SMTP not configured, email not sent. Request is logged.`,
        );
      } else {
        await this.emailService.sendMail({
          to: contactEmail.value,
          subject: `Quote request: ${productName}`,
          text: [
            'A new quote request was received.',
            '',
            `Product: ${productName}`,
            `SKU: ${product.sku}`,
            `Product page: /products/${product.slug}`,
            `Quantity: ${dto.quantity}`,
            `Customer: ${customerName}`,
            `Email: ${dto.customerEmail.trim()}`,
            `Phone: ${dto.customerPhone?.trim() || 'Not provided'}`,
            '',
            'Additional details:',
            dto.message?.trim() || 'None provided',
          ].join('\n'),
        });
      }
    } else {
      this.logger.warn(
        `Quote request from ${customerName} for ${productName} received but store contactEmail is not set. Request is logged.`,
      );
    }

    return { message: 'Your quote request has been received.' };
  }

  /** Admin: list all quote requests from the audit log. */
  findAll() {
    return this.prisma.auditLog.findMany({
      where: { action: 'QUOTE_REQUEST', entityType: 'Product' },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
