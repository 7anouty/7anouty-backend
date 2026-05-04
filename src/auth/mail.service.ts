import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend;
  private readonly from: string;

  constructor() {
    this.resend = new Resend(process.env.RESEND_API_KEY);
    this.from = process.env.EMAIL_FROM ?? '7anouty <onboarding@resend.dev>';
  }

  async sendMail(options: {
    to: string;
    subject: string;
    text: string;
    html?: string;
    attachments?: Array<{
      filename: string;
      content: Buffer;
    }>;
  }) {
    try {
      const result = await this.resend.emails.send({
        from: this.from,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
        attachments: options.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content.toString('base64'),
        })),
      });

      this.logger.log(`Email sent: ${result.data?.id}`);
      return result;
    } catch (err: any) {
      this.logger.error('Email failed', err);
      throw err;
    }
  }

  async sendVerificationEmail(email: string, token: string) {
    const baseUrl = process.env.APP_URL ?? 'http://localhost:3000';
    const verifyUrl = `${baseUrl}/verify-email.html?token=${encodeURIComponent(token)}`;

    await this.sendMail({
      to: email,
      subject: 'Verify your email',
      text: `Verify your email: ${verifyUrl}`,
      html: `<p>Click to verify:</p><a href="${verifyUrl}">${verifyUrl}</a>`,
    });
  }
}
