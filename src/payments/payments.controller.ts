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

@ApiTags('Payments')
@Controller('payments')
export class PaymentsPublicController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly config: ConfigService,
  ) {}

  @SkipThrottle()
  @Get('return/success')
  @ApiOperation({ summary: 'Payment success - return from Chargily' })
  paymentSuccess(@Req() req: Request, @Res() res: Response) {
    const orderId = String((req.query as any).order_id ?? '');
    const type = String((req.query as any).type ?? 'order');

    console.log(`✅ Payment success - Order: ${orderId}, Type: ${type}`);

    // ✅ Return HTML that closes the browser and shows success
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
            padding: 20px;
          }
          .container {
            text-align: center;
            color: white;
            max-width: 400px;
          }
          .checkmark {
            width: 80px;
            height: 80px;
            margin: 0 auto 30px;
            border: 3px solid white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 50px;
            animation: scale 0.5s ease-in-out;
          }
          @keyframes scale {
            0% { transform: scale(0); }
            100% { transform: scale(1); }
          }
          h1 {
            font-size: 28px;
            font-weight: 900;
            margin-bottom: 10px;
            letter-spacing: 0.5px;
          }
          p {
            font-size: 16px;
            margin-bottom: 20px;
            opacity: 0.95;
            line-height: 1.5;
          }
          .order-id {
            font-size: 12px;
            opacity: 0.7;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid rgba(255,255,255,0.2);
          }
          .loading-text {
            font-size: 12px;
            opacity: 0.8;
            margin-top: 20px;
            animation: blink 1.5s infinite;
          }
          @keyframes blink {
            0%, 100% { opacity: 0.8; }
            50% { opacity: 0.3; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="checkmark">✓</div>
          <h1>تم قبول الدفع</h1>
          <h1>Payment Successful!</h1>
          <p>يتم إرجاعك إلى التطبيق</p>
          <p>Returning to app...</p>
          <div class="order-id">
            <div>Order ID: ${orderId || 'Processing...'}</div>
          </div>
          <div class="loading-text">Closing...</div>
        </div>

        <script>
          // ✅ Close the browser after 1 second
          window.addEventListener('load', function() {
            setTimeout(function() {
              try {
                // Try to close the window
                window.close();
              } catch(e) {
                console.log('Could not close window');
              }
            }, 1000);
          });

          // ✅ For iOS WebView
          if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.close) {
            try {
              window.webkit.messageHandlers.close.postMessage({
                status: 'success',
                orderId: '${orderId}',
                type: '${type}'
              });
            } catch(e) {
              console.log('webkit close failed');
            }
          }

          // ✅ For React Native WebBrowser
          if (window.RNWebView) {
            try {
              window.RNWebView.postMessage(JSON.stringify({
                status: 'success',
                orderId: '${orderId}'
              }));
            } catch(e) {
              console.log('RNWebView message failed');
            }
          }
        </script>
      </body>
    </html>
  `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.send(html);
  }

  @SkipThrottle()
  @Get('return/failure')
  @ApiOperation({ summary: 'Payment failure - return from Chargily' })
  paymentFailure(@Req() req: Request, @Res() res: Response) {
    const orderId = String((req.query as any).order_id ?? '');

    console.log(`❌ Payment failed - Order: ${orderId}`);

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
            padding: 20px;
          }
          .container {
            text-align: center;
            color: white;
            max-width: 400px;
          }
          .icon {
            width: 80px;
            height: 80px;
            margin: 0 auto 30px;
            border: 3px solid white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 50px;
          }
          h1 {
            font-size: 28px;
            font-weight: 900;
            margin-bottom: 10px;
          }
          p {
            font-size: 16px;
            margin-bottom: 10px;
            opacity: 0.95;
          }
          .hint {
            font-size: 12px;
            opacity: 0.8;
            margin-top: 20px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">✕</div>
          <h1>فشل الدفع</h1>
          <h1>Payment Failed</h1>
          <p>يرجى المحاولة مرة أخرى</p>
          <p>Please try again</p>
          <div class="hint">Closing...</div>
        </div>

        <script>
          window.addEventListener('load', function() {
            setTimeout(function() {
              try {
                window.close();
              } catch(e) {}
            }, 2000);
          });
        </script>
      </body>
    </html>
  `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  }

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
      console.error('❌ Missing raw body');
      throw new BadRequestException('Missing raw body');
    }

    if (!signature) {
      console.error('❌ Missing signature header');
      throw new BadRequestException('Missing signature header');
    }

    console.log(
      '📨 Webhook received with signature:',
      signature.substring(0, 20) + '...',
    );

    // ✅ VERIFY SIGNATURE
    const isValid = this.paymentsService.verifyWebhookSignature(
      rawBody,
      signature,
    );
    if (!isValid) {
      console.error('❌ Signature verification failed!');
      console.error('   Raw body:', rawBody.substring(0, 100));
      console.error('   Signature:', signature);
      throw new BadRequestException('Invalid signature');
    }

    console.log('✅ Signature verified');

    // ✅ PROCESS WEBHOOK
    const event = JSON.parse(rawBody);
    console.log('📥 Processing event:', event.type);

    await this.paymentsService.handleWebhook(event);

    return { received: true };
  }
}
