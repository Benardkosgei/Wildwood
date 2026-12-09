import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class EmailService implements OnModuleDestroy {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;

  isConfigured(): boolean {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT);
    const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
    const user = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM?.trim();
    return Boolean(
      host &&
        Number.isInteger(port) &&
        port >= 1 &&
        port <= 65535 &&
        ['true', 'false'].includes(secureValue ?? '') &&
        user &&
        password &&
        from,
    );
  }

  /** Returns the persistent transporter, creating it once on first use. */
  private getTransporter(): Transporter | null {
    if (!this.isConfigured()) return null;
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST!.trim(),
        port: Number(process.env.SMTP_PORT),
        secure: process.env.SMTP_SECURE?.trim().toLowerCase() === 'true',
        auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASSWORD! },
        pool: true,
        maxConnections: 5,
      });
    }
    return this.transporter;
  }

  async sendMail(options: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<void> {
    const transport = this.getTransporter();
    if (!transport) {
      this.logger.warn(`Email not sent (SMTP not configured): ${options.subject} -> ${options.to}`);
      return;
    }
    try {
      await transport.sendMail({
        from: process.env.SMTP_FROM!.trim(),
        ...options,
      });
    } catch (error) {
      this.logger.error(
        `Could not deliver email to ${options.to}: ${options.subject}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  onModuleDestroy() {
    if (this.transporter) {
      this.transporter.close();
      this.transporter = null;
    }
  }
}
