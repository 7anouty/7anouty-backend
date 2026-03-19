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
import { sendResponse } from '../utils/response';
import type { AuthenticatedRequest } from '../types/authReq.type';
import { ListAchatsService } from './list-achats.service';
import { CreateListAchatsDto } from './dto/create-list-achats.dto';
import { UpdateListAchatsDto } from './dto/update-list-achats.dto';
import { ListAchatsProductsDto } from './dto/list-achats-products.dto';

@Controller('list-achats')
@UseGuards(JwtAuthGuard)
export class ListAchatsController {
  constructor(private readonly listAchatsService: ListAchatsService) {}

  @Post()
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateListAchatsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.create(req.user.sub, dto);
    return sendResponse(res, StatusCodes.CREATED, true, data, 'List created');
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.listAchatsService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Get(':id/products')
  async listProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.listProducts(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post(':id/products')
  async addProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ListAchatsProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.addProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products added');
  }

  @Patch(':id/products')
  async replaceProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ListAchatsProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.replaceProducts(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, StatusCodes.OK, true, data, 'Products replaced');
  }

  @Delete(':id/products')
  async removeProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ListAchatsProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.removeProducts(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, StatusCodes.OK, true, data, 'Products removed');
  }

  @Get(':id')
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateListAchatsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.update(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'List updated');
  }

  @Delete(':id')
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.remove(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'List deleted');
  }
}
