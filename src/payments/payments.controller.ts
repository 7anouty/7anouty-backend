import {
  BadRequestException,
  Body,
  Controller,
  createParamDecorator,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { ExecutionContext, RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { sendResponse } from '../utils/response';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { PaymentsService } from './payments.service';
import { SkipThrottle } from '@nestjs/throttler';
import { prisma } from '../prisma.client';

type AuthenticatedRequest = Request & { user: { sub: string } };
export const GetUserId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.sub;
  },
);

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @SkipThrottle()
  @Post('checkout')
  @ApiOperation({
    summary: 'Create Chargily checkout and return checkoutUrl',
  })
  @ApiResponse({
    status: 201,
    schema: {
      example: {
        success: true,
        message: 'Checkout created',
        data: {
          orderId: 'cm123abc',
          checkoutUrl: 'https://pay.chargily.dz/test/checkouts/xxx/pay',
          checkoutId: 'chk_xxx',
          montant: 5000,
          message: 'Open checkoutUrl in your browser to complete payment',
        },
      },
    },
  })
  async createCheckout(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateCheckoutDto,
    @Res() res: Response,
  ) {
    const data = await this.paymentsService.createCheckout(req.user.sub, dto);
    return sendResponse(
      res,
      HttpStatus.CREATED,
      true,
      data,
      'Checkout created',
    );
  }

  @SkipThrottle()
  @Post('wallet/topup')
  @ApiOperation({ summary: 'Top up user wallet using Chargily' })
  @ApiBody({
    schema: {
      example: {
        amount: 2000,
      },
    },
  })
  @ApiResponse({
    status: 201,
    schema: {
      example: {
        success: true,
        message: 'Checkout created',
        data: {
          checkoutUrl: 'https://pay.chargily.dz/test/checkouts/xxx/pay',
          checkoutId: 'chk_abc',
          montant: 2000,
        },
      },
    },
  })
  async walletTopUp(
    @Req() req: AuthenticatedRequest,
    @Body('amount') amount: number,
    @Res() res: Response,
  ) {
    const userId = req.user?.sub;
    if (!userId) throw new ForbiddenException('Missing authenticated user');

    const data = await this.paymentsService.createWalletTopUpCheckout(
      userId,
      amount,
    );

    return sendResponse(res, HttpStatus.CREATED, true, data);
  }

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'List my orders' })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.paymentsService.findAll(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id')
  @ApiOperation({ summary: 'Get one order by id' })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paymentsService.findOne(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }
}

/**
 * PUBLIC CONTROLLER - No auth guard
 * Handles Chargily redirects and webhooks
 */
@ApiTags('Payments')
@Controller('payments')
export class PaymentsPublicController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly config: ConfigService,
  ) {}

  /**
   * SUCCESS REDIRECT - Called by Chargily after successful payment
   * Redirects back to mobile app with deep link
   */
  @SkipThrottle()
  @Get('return/success')
  @ApiOperation({ summary: 'Public success return route for Chargily' })
  async paymentSuccess(@Req() req: Request, @Res() res: Response) {
    const checkoutId = String((req.query as any).checkout_id ?? '');
    const orderId = String((req.query as any).order_id ?? '');

    console.log(
      `✅ Payment Success - Checkout: ${checkoutId}, Order: ${orderId}`,
    );

    try {
      // If there's a wallet topup, process it
      if (checkoutId) {
        const order = await prisma.order.findFirst({
          where: { chargilyCheckoutId: checkoutId },
        });


          const client = await prisma.client.findUnique({
            where: { idClient: order?.idClient },
          });

          if (client) {
            await prisma.client.update({
              where: { idClient: client.idClient },
              data: {
                solde: { increment: order?.montant },
              },
            });
            console.log(
              `✅ Wallet topup processed: +${order?.montant} DA`,
            );
          }
      }
    } catch (error) {
      console.error('Error processing wallet topup:', error);
    }

    // Return HTML that redirects to deep link
    const deepLinkUrl = `7anouty://payment-success?checkout_id=${encodeURIComponent(checkoutId)}&order_id=${encodeURIComponent(orderId)}`;

    const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment Success</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #059669 0%, #10b981 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            color: white;
          }
          .container {
            text-align: center;
          }
          .checkmark {
            width: 80px;
            height: 80px;
            margin: 0 auto 20px;
            border: 4px solid white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 50px;
            animation: scaleIn 0.5s ease;
          }
          @keyframes scaleIn {
            from { transform: scale(0.5); opacity: 0; }
            to { transform: scale(1); opacity: 1; }
          }
          h1 { margin: 0 0 10px; font-size: 28px; font-weight: 900; }
          p { margin: 0; font-size: 14px; opacity: 0.9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="checkmark">✓</div>
          <h1>تم قبول الدفع!</h1>
          <p>Payment Successful</p>
          <p style="margin-top: 20px; font-size: 12px;">Returning to app...</p>
        </div>
 
        <script>
          // Redirect to deep link immediately
          setTimeout(() => {
            window.location.href = '${deepLinkUrl}';
          }, 800);
 
          // Fallback: close window after 2 seconds
          setTimeout(() => {
            try {
              window.close();
            } catch (e) {
              console.log('Close failed');
            }
          }, 2500);
        </script>
      </body>
    </html>
    `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.send(html);
  }

  /**
   * FAILURE REDIRECT - Called by Chargily after failed payment
   */
  @SkipThrottle()
  @Get('return/failure')
  @ApiOperation({ summary: 'Public failure return route for Chargily' })
  paymentFailure(@Req() req: Request, @Res() res: Response) {
    const checkoutId = String((req.query as any).checkout_id ?? '');
    const orderId = String((req.query as any).order_id ?? '');

    console.log(
      `❌ Payment Failed - Checkout: ${checkoutId}, Order: ${orderId}`,
    );

    const deepLinkUrl = `7anouty://payment-failure?checkout_id=${encodeURIComponent(checkoutId)}&order_id=${encodeURIComponent(orderId)}`;

    const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment Failed</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #dc2626 0%, #ef4444 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            color: white;
          }
          .container { text-align: center; }
          .icon { font-size: 70px; margin-bottom: 20px; }
          h1 { margin: 0 0 10px; font-size: 28px; font-weight: 900; }
          p { margin: 0; font-size: 14px; opacity: 0.9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">✕</div>
          <h1>فشل الدفع</h1>
          <p>Payment Failed</p>
          <p style="margin-top: 20px; font-size: 12px;">Returning to app...</p>
        </div>
 
        <script>
          setTimeout(() => {
            window.location.href = '${deepLinkUrl}';
          }, 800);
 
          setTimeout(() => {
            try { window.close(); } catch (e) {}
          }, 2500);
        </script>
      </body>
    </html>
    `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.send(html);
  }

  /**
   * WEBHOOK - Receives payment confirmation from Chargily
   */
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Public Chargily webhook endpoint' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('signature') signature: string,
  ) {
    const rawBody = req.rawBody?.toString('utf8');

    if (!rawBody) {
      console.error('Webhook: Missing raw body');
      throw new BadRequestException('Missing raw body');
    }

    if (!signature) {
      console.error('Webhook: Missing signature header');
      throw new BadRequestException('Missing signature header');
    }

    console.log('Webhook received');
    console.log('   Signature:', signature.substring(0, 20) + '...');
    console.log('   Body size:', rawBody.length, 'bytes');

    const isValid = this.paymentsService.verifyWebhookSignature(
      rawBody,
      signature,
    );

    if (!isValid) {
      console.error('SECURITY: Signature verification FAILED');
      throw new BadRequestException('Invalid signature');
    }

    console.log('✅ Webhook: Signature verified successfully');

    try {
      const event = JSON.parse(rawBody);
      console.log('📥 Processing event type:', event.type);

      await this.paymentsService.handleWebhook(event);

      console.log('Webhook: Event processed successfully');
    } catch (error) {
      console.error('Webhook: Error processing event:', error);
    }

    return { received: true };
  }
}
