import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  Res,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { Request, Response } from 'express';
import { PaniersService } from './paniers.service';
import { CreatePanierDto } from './dto/create-panier.dto';
import { UpdatePanierDto } from './dto/update-panier.dto';
import { UpdateProduitPanierDto } from './dto/update-produit-panier.dto';
import { AddProduitPanierDto } from './dto/add-produit-panier.dto';
import { CheckoutPanierDto } from './dto/checkout-panier.dto';
import { sendResponse } from '../utils/response';
import { ListProduitPanierDto } from './dto/list-produit-panier.dto';

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
  };
};

@Controller('paniers')
@UseGuards(JwtAuthGuard)
export class PaniersController {
  constructor(private readonly paniersService: PaniersService) {}

  @Post()
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.create(req.user.sub, dto);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Panier created');
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.paniersService.findAll(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get(':id')
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.findOne(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdatePanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.update(req.user.sub, id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Panier updated');
  }

  @Delete(':id')
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.remove(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Panier deleted');
  }

  @Get(':id/items')
  async listItems(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.listProduitsPanier(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post(':id/items')
  async addItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AddProduitPanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.addProduitToPanier(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Item added');
  }

  @Patch(':id/items/:idProduit')
  async updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idProduit') idProduit: string,
    @Body() dto: UpdateProduitPanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.updateProduitInPanier(
      req.user.sub,
      id,
      idProduit,
      dto,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Item updated');
  }

  @Delete(':id/items/:idProduit')
  async removeItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idProduit') idProduit: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.removeProduitFromPanier(
      req.user.sub,
      id,
      idProduit,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Item removed');
  }

  @Post(':id/checkout')
  async checkout(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CheckoutPanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.checkoutPanier(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Checkout successful');
  }

  @Get(':id/recu')
  async getRecuByPanier(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.getRecuByPanier(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }
}
