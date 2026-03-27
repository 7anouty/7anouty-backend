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
import type { Request, Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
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

@ApiTags('Paniers')
@ApiBearerAuth()
@Controller('paniers')
@UseGuards(JwtAuthGuard)
export class PaniersController {
  constructor(private readonly paniersService: PaniersService) {}

  @Post()
  @ApiOperation({ summary: 'Create a panier' })
  @ApiResponse({
    status: 201,
    schema: {
      example: {
        success: true,
        message: 'Panier created',
        data: {
          idPanier: 'cmpanier123',
          idClient: 'cmclient123',
          idCaddie: null,
          poidsTotale: 0,
          dateCreation: '2026-03-26T00:00:00.000Z',
        },
      },
    },
  })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.create(req.user.sub, dto);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Panier created');
  }

  @Get()
  @ApiOperation({ summary: 'List my paniers' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idPanier: 'cmpanier123',
            idClient: 'cmclient123',
            idCaddie: null,
            poidsTotale: 0,
            dateCreation: '2026-03-26T00:00:00.000Z',
          },
        ],
      },
    },
  })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.paniersService.findAll(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get panier by id' })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.findOne(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update panier by id' })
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
  @ApiOperation({ summary: 'Delete panier by id' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.remove(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Panier deleted');
  }

  @Get(':id/items')
  @ApiOperation({ summary: 'List items in panier' })
  async listItems(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.listProduitsPanier(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post(':id/items')
  @ApiOperation({ summary: 'Add product to panier' })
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
  @ApiOperation({ summary: 'Update panier item quantity' })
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
  @ApiOperation({ summary: 'Remove product from panier' })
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
  @ApiOperation({ summary: 'Checkout panier -> generate recu' })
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
  @ApiOperation({ summary: 'Get recu linked to panier' })
  async getRecuByPanier(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.getRecuByPanier(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }
}
