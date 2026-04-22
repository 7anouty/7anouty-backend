import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { sendResponse } from '../utils/response';
import { IotService } from './iot.service';
import { AuthenticateCartDto } from './dto/authenticate-cart.dto';

@ApiTags('IoT')
@Controller('iot')
export class IotController {
  constructor(private readonly iotService: IotService) {}

  @Post('auth/scan-qr')
  @ApiOperation({ summary: 'Authenticate customer via QR code scan (IoT)' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Customer authenticated',
        data: {
          userId: 'cmusr123',
          clientId: 'cmclt123',
          panierId: 'cmpan123',
          customerName: 'Ahmed Benali',
          allergies: ['lactose', 'sucre'],
          token: 'jwt_token_here',
        },
      },
    },
  })
  async authenticateCart(@Body() dto: AuthenticateCartDto, @Res() res: Response) {
    const data = await this.iotService.authenticateCart(dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Customer authenticated');
  }
}