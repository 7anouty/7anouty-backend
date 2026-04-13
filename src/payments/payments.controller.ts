import {
  BadRequestException,
  Body,
  Controller,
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
import type { Request, Response } from 'express';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaymentsService } from './payments.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { sendResponse } from '../utils/response';

type AuthenticatedRequest = Request & { user: { sub: string } };

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('checkout')
  @ApiOperation({ summary: 'Create Chargily checkout — returns checkoutUrl to open in browser' })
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
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Checkout created');
  }

  @Get()
  @ApiOperation({ summary: 'List my orders' })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.paymentsService.findAll(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by id' })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paymentsService.findOne(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('success')
  @ApiOperation({ summary: 'Payment success redirect (backend-only testing)' })
  async paymentSuccess(@Req() req: Request, @Res() res: Response) {
    const orderId = (req.query as any).order_id;
    return res.status(HttpStatus.OK).json({
      success: true,
      message: 'Payment completed successfully',
      orderId: orderId ?? null,
    });
  }

  @Get('failure')
  @ApiOperation({ summary: 'Payment failure redirect (backend-only testing)' })
  async paymentFailure(@Req() req: Request, @Res() res: Response) {
    const orderId = (req.query as any).order_id;
    return res.status(HttpStatus.OK).json({
      success: false,
      message: 'Payment failed or was cancelled',
      orderId: orderId ?? null,
    });
  }
}

@Controller('payments')
export class PaymentsWebhookController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Chargily webhook — no auth, receives payment events' })
  async handleWebhook(
    @Headers('signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ) {
    const rawBody = req.rawBody?.toString('utf8');

    if (!rawBody || !signature) {
      throw new BadRequestException('Missing signature or body');
    }

    const isValid = this.paymentsService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody);
    await this.paymentsService.handleWebhook(event);

    return { received: true };
  }
}