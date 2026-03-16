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
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { Request } from 'express';
import { PaniersService } from './paniers.service';
import { CreatePanierDto } from './dto/create-panier.dto';
import { UpdatePanierDto } from './dto/update-panier.dto';
import { UpdateProduitPanierDto } from './dto/update-produit-panier.dto';
import { AddProduitPanierDto } from './dto/add-produit-panier.dto';
import { CheckoutPanierDto } from './dto/checkout-panier.dto';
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
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreatePanierDto) {
    return this.paniersService.create(req.user.sub, dto);
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest) {
    return this.paniersService.findAll(req.user.sub);
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.paniersService.findOne(req.user.sub, id);
  }

  @Patch(':id')
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdatePanierDto,
  ) {
    return this.paniersService.update(req.user.sub, id, dto);
  }

  @Delete(':id')
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.paniersService.remove(req.user.sub, id);
  }

  @Get(':id/items')
  async listItems(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Query() query: ListProduitPanierDto,) {
    return this.paniersService.listProduitsPanier(req.user.sub, id, query);
  }

  @Post(':id/items')
  async addItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: AddProduitPanierDto,
  ) {
    return this.paniersService.addProduitToPanier(req.user.sub, id, dto);
  }

  @Patch(':id/items/:idProduit')
  async updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idProduit') idProduit: string,
    @Body() dto: UpdateProduitPanierDto,
  ) {
    return this.paniersService.updateProduitInPanier(
      req.user.sub,
      id,
      idProduit,
      dto,
    );
  }

  @Delete(':id/items/:idProduit')
  async removeItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idProduit') idProduit: string,
  ) {
    return this.paniersService.removeProduitFromPanier(
      req.user.sub,
      id,
      idProduit,
    );
  }

  @Post(':id/checkout')
  async checkout(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CheckoutPanierDto,
  ) {
    return this.paniersService.checkoutPanier(req.user.sub, id, dto);
  }

  @Get(':id/recu')
  async getRecuByPanier(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.paniersService.getRecuByPanier(req.user.sub, id);
  }
}
