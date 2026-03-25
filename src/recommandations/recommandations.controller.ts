import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { RecommandationsService } from './recommandations.service';
import { CreateRecommandationDto } from './dto/create-recommandation.dto';
import { UpdateRecommandationDto } from './dto/update-recommandation.dto';
import { RecommandationProductsDto } from './dto/recommandation-products.dto';

@Controller('recommandations')
@UseGuards(JwtAuthGuard)
export class RecommandationsController {
  constructor(private readonly recService: RecommandationsService) {}

  @Get('me')
  async myRecs(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findMine(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateRecommandationDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.create(req.user.sub, dto);
    return sendResponse(res, StatusCodes.CREATED, true, data, 'Recommandation created');
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateRecommandationDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.update(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Recommandation updated');
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.remove(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Recommandation deleted');
  }

  @Get(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.listProducts(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async addProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RecommandationProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.addProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products added');
  }

  @Patch(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async replaceProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RecommandationProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.replaceProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products replaced');
  }

  @Delete(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async removeProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RecommandationProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.removeProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products removed');
  }
}
