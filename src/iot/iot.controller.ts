import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../types/authReq.type';
import { sendResponse } from '../utils/response';
import { AuthenticateCartDto } from './dto/authenticate-cart.dto';
import { GetLatestWeightDto } from './dto/get-latest-weight.dto';
import { RecordWeightDto } from './dto/record-weight.dto';
import { IotService } from './iot.service';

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
  async authenticateCart(
    @Body() dto: AuthenticateCartDto,
    @Res() res: Response,
  ) {
    const data = await this.iotService.authenticateCart(dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Customer authenticated');
  }

  @Post('weight/readings')
  @ApiOperation({ summary: 'Receive weight reading from ESP32 weight sensor' })
  @ApiBody({
    type: RecordWeightDto,
    examples: {
      default: {
        summary: 'Weight reading',
        value: {
          idCaddie: 'cmcaddie123',
          weight: 1.245,
          unit: 'kg',
          rawWeight: 1.247,
          isStable: true,
          source: 'HX711',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    schema: {
      example: {
        success: true,
        message: 'Weight reading received',
        data: {
          idWeightReading: 'cmweight123',
          idCaddie: 'cmcaddie123',
          weightKg: 1.245,
          weightGrams: 1245,
          isStable: true,
          source: 'HX711',
          capturedAt: '2026-04-24T17:35:00.000Z',
        },
      },
    },
  })
  async recordWeight(@Body() dto: RecordWeightDto, @Res() res: Response) {
    const data = await this.iotService.recordWeight(dto);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Weight reading received');
  }

  @Get('weight/:idCaddie')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Get latest weight reading for current client caddie (optionally validate FRUITS_LEGUMES product)',
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Latest weight reading',
        data: {
          idWeightReading: 'cmweight123',
          idCaddie: 'cmcaddie123',
          weightKg: 1.245,
          weightGrams: 1245,
          isStable: true,
          source: 'HX711',
          capturedAt: '2026-04-24T17:35:00.000Z',
          idProduit: 'cmprod123',
          nomProduit: 'Pommes Golden',
          categorie: 'FRUITS_LEGUMES',
          prixP: 320,
          estimatedSubtotal: 398.4,
        },
      },
    },
  })
  async getLatestWeight(
    @Req() req: AuthenticatedRequest,
    @Param('idCaddie') idCaddie: string,
    @Query() query: GetLatestWeightDto,
    @Res() res: Response,
  ) {
    const data = await this.iotService.getLatestWeightForApp(
      req.user.sub,
      idCaddie,
      query,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Latest weight reading');
  }
}
