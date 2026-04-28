import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { readFileSync } from 'fs';
import { join } from 'path';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter?: nodemailer.Transporter;
  private readonly from: string;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT
      ? Number(process.env.SMTP_PORT)
      : undefined;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    this.from = process.env.SMTP_FROM ?? 'no-reply@7anouty.com';

    if (host && port && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        family: 4,
      });
    } else {
      this.logger.warn(
        'SMTP not configured. Verification emails will be logged only.',
      );
    }
  }

  async sendVerificationEmail(email: string, token: string) {
    const baseUrl = process.env.APP_URL ?? 'http://localhost:3000';
    const verifyUrl = `${baseUrl}/verify-email.html?token=${encodeURIComponent(token)}`;

    const subject = 'Verify your email';
    const text = `Click this link to verify your email: ${verifyUrl}`;

    const templatePath = join(
      process.cwd(),
      'src',
      'auth',
      'template',
      'verify-email.html',
    );
    const rawHtml = readFileSync(templatePath, 'utf8');
    const html = rawHtml.replaceAll('{{VERIFY_URL}}', verifyUrl);

    if (!this.transporter) {
      this.logger.log(`[MAIL MOCK] to=${email} verifyUrl=${verifyUrl}`);
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to: email,
      subject,
      text,
      html,
    });
  }

  async sendMail(options: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    attachments?: Array<{
      filename: string;
      content: Buffer;
      contentType?: string;
    }>;
  }) {
    if (!this.transporter) {
      this.logger.log(
        `[MAIL MOCK] to=${options.to} subject=${options.subject}`,
      );
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments,
    });
  }
}
