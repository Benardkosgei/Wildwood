import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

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

  async sendMail(options: { to: string; subject: string; text: string }): Promise<void> {
    if (!this.isConfigured()) {
      this.logger.warn(`Email not sent (SMTP not configured): ${options.subject} -> ${options.to}`);
      return;
    }
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE?.trim().toLowerCase() === 'true',
      auth: { user: process.env.SMTP_USER!.trim(), pass: process.env.SMTP_PASSWORD! },
    });
    try {
      await transport.sendMail({ from: process.env.SMTP_FROM!.trim(), ...options });
    } catch (error) {
      this.logger.error(
        `Could not deliver email to ${options.to}: ${options.subject}`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      transport.close();
    }
  }
}
