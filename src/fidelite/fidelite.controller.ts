import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  Res,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FideliteService } from './fidelite.service';
import { sendResponse } from '../utils/response';
import { LoyaltySummaryDto } from './dto/loyalty-summary.dto';
import { DiscountResultDto } from './dto/discount-result.dto';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { SkipThrottle } from '@nestjs/throttler';

type AuthenticatedRequest = Request & { user: { sub: string } };

@ApiTags('Fidelite')
@ApiBearerAuth()
@Controller('fidelite')
@UseGuards(JwtAuthGuard)
export class FideliteController {
  constructor(private readonly fideliteService: FideliteService) {}

  @SkipThrottle()
  @Get('me')
  @ApiOperation({ summary: 'My points + discount tiers' })
  @ApiResponse({ status: 200, type: LoyaltySummaryDto })
  async getMySummary(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.fideliteService.getMySummary(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get('history')
  @ApiOperation({ summary: 'List my points transaction history' })
  async history(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.fideliteService.listHistory(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Post('apply-discount')
  @ApiOperation({ summary: 'Apply points discount to cart' })
  @ApiResponse({ status: 200, type: DiscountResultDto })
  async applyDiscount(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ApplyDiscountDto,
    @Res() res: Response,
  ) {
    const data = await this.fideliteService.applyDiscount(
      req.user.sub,
      dto.idPanier,
      dto.pointsToUse,
    );
    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Discount applied successfully',
    );
  }
}
