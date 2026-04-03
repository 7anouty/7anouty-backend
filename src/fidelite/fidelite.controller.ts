import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  Res,
  HttpStatus,
  Delete,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleUtilisateur, CouponStatus } from '@prisma/client';
import { FideliteService } from './fidelite.service';
import { sendResponse } from '../utils/response';
import { CreateRewardDto } from './dto/create-reward.dto';
import { UpdateRewardDto } from './dto/update-reward.dto';
import { Roles } from '../auth/decorators/roles.decorator';

type AuthenticatedRequest = Request & { user: { sub: string } };

@ApiTags('Fidelite')
@ApiBearerAuth()
@Controller('fidelite')
@UseGuards(JwtAuthGuard)
export class FideliteController {
  constructor(private readonly fideliteService: FideliteService) {}

  @Get('me')
  @ApiOperation({ summary: 'My points + rewards summary' })
  async getMySummary(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.fideliteService.getMySummary(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('rewards')
  @ApiOperation({ summary: 'List rewards for client' })
  async listRewards(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.fideliteService.listRewardsForClient(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post('rewards/:id/redeem')
  @ApiOperation({ summary: 'Redeem reward -> coupon' })
  async redeem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.fideliteService.redeemReward(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Reward redeemed');
  }

  @Get('coupons')
  @ApiOperation({ summary: 'List my coupons' })
  async listCoupons(
    @Req() req: AuthenticatedRequest,
    @Query('status') status: CouponStatus,
    @Res() res: Response,
  ) {
    const data = await this.fideliteService.listCoupons(req.user.sub, status);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('history')
  @ApiOperation({ summary: 'List my points history' })
  async history(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.fideliteService.listHistory(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('admin/rewards')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listAdmin(@Res() res: Response) {
    const data = await this.fideliteService.listRewardsAdmin();
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post('admin/rewards')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async create(@Body() dto: CreateRewardDto, @Res() res: Response) {
    const data = await this.fideliteService.createReward(dto);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Reward created');
  }

  @Patch('admin/rewards/:id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async update(@Param('id') id: string, @Body() dto: UpdateRewardDto, @Res() res: Response) {
    const data = await this.fideliteService.updateReward(id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Reward updated');
  }

  @Delete('admin/rewards/:id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async remove(@Param('id') id: string, @Res() res: Response) {
    const data = await this.fideliteService.deleteReward(id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Reward deleted');
  }
}
