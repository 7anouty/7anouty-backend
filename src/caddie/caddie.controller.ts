import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleUtilisateur } from '@prisma/client';
import { sendResponse } from '../utils/response';
import type { AuthenticatedRequest } from '../types/authReq.type';
import { CaddiesService } from './caddie.service';

@Controller('caddies')
@UseGuards(JwtAuthGuard)
export class CaddiesController {
  constructor(private readonly caddiesService: CaddiesService) {}

  @Get('me')
  async myCaddie(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.getMyCaddie(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post(':id/use')
  async useCaddie(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.useCaddie(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie assigned');
  }

  @Delete(':id/use')
  async releaseCaddie(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.releaseCaddie(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie released');
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async create(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.create(req.user.sub);
    return sendResponse(res, StatusCodes.CREATED, true, data, 'Caddie created');
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.remove(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie deleted');
  }
}
