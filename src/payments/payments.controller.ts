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
  @ApiOperation({ summary: 'Public success return route for Chargily' })
  paymentSuccess(@Req() req: Request, @Res() res: Response) {
    const orderId = String((req.query as any).order_id ?? '');
    const frontendUrl = this.config.get<string>('FRONTEND_URL');

    if (frontendUrl) {
      const base = frontendUrl.replace(/\/$/, '');
      return res.redirect(
        `${base}/payment-result?status=success&order_id=${encodeURIComponent(orderId)}`,
      );
    }

    return res.status(HttpStatus.OK).json({
      success: true,
      message: 'Payment completed successfully',
      orderId: orderId || null,
    });
  }

  @SkipThrottle()
  @Get('return/failure')
  @ApiOperation({ summary: 'Public failure return route for Chargily' })
  paymentFailure(@Req() req: Request, @Res() res: Response) {
    const orderId = String((req.query as any).order_id ?? '');
    const frontendUrl = this.config.get<string>('FRONTEND_URL');

    if (frontendUrl) {
      const base = frontendUrl.replace(/\/$/, '');
      return res.redirect(
        `${base}/payment-result?status=failure&order_id=${encodeURIComponent(orderId)}`,
      );
    }

    return res.status(HttpStatus.OK).json({
      success: false,
      message: 'Payment failed or was cancelled',
      orderId: orderId || null,
    });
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

  console.log('📨 Webhook received with signature:', signature.substring(0, 20) + '...');

  // ✅ VERIFY SIGNATURE
  const isValid = this.paymentsService.verifyWebhookSignature(rawBody, signature);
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
