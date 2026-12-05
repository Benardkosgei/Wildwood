import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateQuoteRequestDto } from './dto/create-quote-request.dto.js';

@Injectable()
export class QuoteRequestsService {
  private readonly logger = new Logger(QuoteRequestsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateQuoteRequestDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, status: 'ACTIVE', deletedAt: null },
      select: { name: true, sku: true, slug: true },
    });
    if (!product) throw new NotFoundException('Product is not available');
    if (dto.customerName.trim().length < 2) {
      throw new BadRequestException('Enter your name to request a quote.');
    }

    const contactEmail = await this.prisma.storeSetting.findUnique({
      where: { key: 'contactEmail' },
      select: { value: true },
    });
    if (!contactEmail?.value.trim()) {
      throw new ServiceUnavailableException('The store contact email is not configured yet.');
    }

    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT);
    const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
    const user = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM?.trim();
    if (
      !host ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      !['true', 'false'].includes(secureValue ?? '') ||
      !user ||
      !password ||
      !from
    ) {
      throw new ServiceUnavailableException(
        'Quote email delivery is not configured yet. Please contact the store on WhatsApp.',
      );
    }

    const transport = nodemailer.createTransport({
      host,
      port,
      secure: secureValue === 'true',
      auth: { user, pass: password },
    });
    const customerName = dto.customerName.trim().replace(/[\r\n]+/g, ' ');
    const productName = product.name.replace(/[\r\n]+/g, ' ').trim();

    try {
      await transport.sendMail({
        from,
        to: contactEmail.value,
        replyTo: { name: customerName, address: dto.customerEmail.trim() },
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
    } catch (error) {
      this.logger.error(
        'Could not deliver a quote request email.',
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        'We could not send your quote request. Please try WhatsApp or try again later.',
      );
    } finally {
      transport.close();
    }

    return { message: 'Your quote request has been sent to the store.' };
  }
}
