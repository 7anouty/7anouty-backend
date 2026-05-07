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
import { SkipThrottle } from '@nestjs/throttler';
import { ReportCvErrorDto } from './dto/report-cv-error.dto';
import { AddProductCvDto } from './dto/add-product-cv.dto';
import { CvResultDto } from './dto/cv-result.dto';
import { ScanProductDto } from './dto/scan-product.dto';

@ApiTags('IoT')
@Controller('iot')
export class IotController {
  constructor(private readonly iotService: IotService) {}

  @SkipThrottle()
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
    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Customer authenticated',
    );
  }

  @SkipThrottle()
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
          isStable: true,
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
          capturedAt: '2026-04-24T17:35:00.000Z',
        },
      },
    },
  })
  async recordWeight(@Body() dto: RecordWeightDto, @Res() res: Response) {
    const data = await this.iotService.recordWeight(dto);
    return sendResponse(
      res,
      HttpStatus.CREATED,
      true,
      data,
      'Weight reading received',
    );
  }

  @SkipThrottle()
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
    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Latest weight reading',
    );
  }

  @SkipThrottle()
  @Post('cart/add-product-cv')
  @ApiOperation({ summary: 'Add product to cart via CV detection (IoT)' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Product added',
        data: {
          product: {
            idProduit: 'cmprod123',
            nomProduit: 'Lait Candia 1L',
            prixP: 150,
            imageP: 'https://...',
            barcode: '3033710074617',
          },
          allergenAlert: {
            hasAllergen: true,
            allergens: ['lactose'],
            message: '⚠️ ATTENTION: Ce produit contient LACTOSE',
          },
          cartTotal: 1500,
          itemCount: 5,
          weightAlert: {
            expectedWeight: 1200,
            actualWeight: 1250,
            difference: 50,
            isValid: true,
          },
          cvConfidence: 0.92,
          detectionMethod: 'CAMERA',
        },
      },
    },
  })
  async addProductCv(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AddProductCvDto,
    @Res() res: Response,
  ) {
    const data = await this.iotService.addProductCv(req.user.sub, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Product added');
  }

  @SkipThrottle()
  @Post('cart/report-cv-error')
  @ApiOperation({
    summary: 'Report CV detection error for model improvement (IoT)',
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Error report received',
        data: {
          reportId: 'err_abc123',
          status: 'QUEUED_FOR_RETRAINING',
          detectedProduct: 'cmprod123',
          actualProduct: {
            idProduit: 'cmprod456',
            nomProduit: 'Yaourt Danone',
            barcode: '3033710099999',
          },
        },
      },
    },
  })
  async reportCvError(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ReportCvErrorDto,
    @Res() res: Response,
  ) {
    const data = await this.iotService.reportCvError(req.user.sub, dto);
    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Error report received - model will be retrained',
    );
  }

  @SkipThrottle()
  @Get('cart/:idPanier/status')
  @ApiOperation({ summary: 'Get current cart status for IoT display' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idPanier: 'cmpan123',
          items: [
            {
              idProduit: 'cmprod123',
              nomProduit: 'Lait Candia 1L',
              qte: 2,
              prixUnitaire: 150,
              subtotal: 300,
              imageP: 'https://...',
            },
          ],
          itemCount: 5,
          subtotal: 1500,
          discounts: 0,
          total: 1500,
          expectedWeight: 1200,
        },
      },
    },
  })
  async getCartStatus(
    @Req() req: AuthenticatedRequest,
    @Param('idPanier') idPanier: string,
    @Res() res: Response,
  ) {
    const data = await this.iotService.getCartStatus(req.user.sub, idPanier);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Post('cv/scan')
  async scanProduct(@Body() dto: ScanProductDto) {
    return this.iotService.handleScan(dto);
  }

  @SkipThrottle()
  @Post('cv/result')
  async handleCvResult(@Body() dto: CvResultDto) {
    return this.iotService.handleCvResult(dto);
  }
}
