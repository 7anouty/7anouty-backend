import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  Res,
  HttpStatus,
  Query,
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
import { sendResponse } from '../utils/response';
import { SkipThrottle } from '@nestjs/throttler';
import { AddOffrePanierDto } from './dto/add-offre-panier.dto';
import { CheckoutPanierDto } from './dto/checkout-panier.dto';
import { RecommendationQueryDto } from '../recommandations/dto/recommendation-query.dto';
import { Public } from '../auth/decorators/public.decorator';
import { RoleUtilisateur } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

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

  // ============================================================================
  // ✅ LEVEL 1: EXACT STATIC ROUTES (POST /, GET /)
  // ============================================================================

  @SkipThrottle()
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

  @SkipThrottle()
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

  // ============================================================================
  // ✅ LEVEL 2: EXACT STATIC SUB-ROUTES (claim, etc.)
  // ============================================================================

  @SkipThrottle()
  @Public()
  @Post('claim')
  @ApiOperation({ summary: 'Cashier claims a client panier via QR token' })
  async claimPanier(@Body() body: { token: string }, @Res() res: Response) {
    const data = await this.paniersService.claimPanier(body.token);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  // ============================================================================
  // ✅ LEVEL 3: TWO-PART PARAMETERIZED ROUTES (/:id/X before /:id)
  // ============================================================================
  // CRITICAL: These MUST come before GET /:id otherwise they never match!

  @SkipThrottle()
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

  @SkipThrottle()
  @Post(':id/items')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiOperation({ summary: 'Add product to panier' })
  @Roles(RoleUtilisateur.CLIENT, RoleUtilisateur.EMPLOYE)
  async addProduitToPanier(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string, // ✅ Fixed: was 'idPanier', route is ':id'
    @Body() dto: AddProduitPanierDto,
    @Query() query: RecommendationQueryDto,
    @Query('clientId') clientId?: string,
  ) {
    return this.paniersService.addProduitToPanier(
      req.user.sub,
      id,
      dto,
      query,
      clientId,
    );
  }

  @SkipThrottle()
  @Patch(':id/items/:idProduit')
  @ApiOperation({ summary: 'Update panier item quantity' })
  async updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idProduit') idProduit: string,
    @Body() dto: UpdateProduitPanierDto,
    @Query() query: RecommendationQueryDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.updateProduitInPanier(
      req.user.sub,
      id,
      idProduit,
      dto,
      query,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Item updated');
  }

  @SkipThrottle()
  @Delete(':id/items/:idProduit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiOperation({ summary: 'Remove product from panier' })
  @Roles(RoleUtilisateur.CLIENT, RoleUtilisateur.EMPLOYE)
  async removeProduitFromPanier(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string, // ✅ Fixed: was 'idPanier', route is ':id'
    @Param('idProduit') idProduit: string,
    @Query() query: RecommendationQueryDto,
    @Query('clientId') clientId?: string,
  ) {
    return this.paniersService.removeProduitFromPanier(
      req.user.sub,
      id,
      idProduit,
      query,
      clientId,
    );
  }

  @SkipThrottle()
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

  @SkipThrottle()
  @Get(':id/qr-token')
  @ApiOperation({
    summary: 'Generate a short-lived QR token for a panier (client)',
  })
  async generateQrToken(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.generateQrToken(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id/validation-preview')
  @ApiOperation({
    summary: 'Get panier validation preview',
  })
  async getValidationPreview(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.getValidationPreview(
      req.user.sub,
      id,
    );

    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Validation preview fetched successfully',
    );
  }

  @SkipThrottle()
  @Post(':id/offres')
  @ApiOperation({ summary: 'Add offer(s) to panier' })
  async addOffer(
    @Req() req,
    @Param('id') id: string,
    @Body() dto: AddOffrePanierDto,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.addOffreToPanier(
      req.user.sub,
      id,
      dto,
    );

    return sendResponse(res, 200, true, data, 'Offer added');
  }

  @SkipThrottle()
  @Patch(':id/offres/:idOffre')
  @ApiOperation({ summary: 'Update offer quantity in panier' })
  async updateOffer(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idOffre') idOffre: string,
    @Body('qte') qte: number,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.updateOffreInPanier(
      req.user.sub,
      id,
      idOffre,
      qte,
    );

    return sendResponse(res, HttpStatus.OK, true, data, 'Offer updated');
  }

  @SkipThrottle()
  @Delete(':id/offres/:idOffre')
  @ApiOperation({ summary: 'Remove offer from panier' })
  async removeOffer(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('idOffre') idOffre: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.removeOffreFromPanier(
      req.user.sub,
      id,
      idOffre,
    );

    return sendResponse(res, HttpStatus.OK, true, data, 'Offer removed');
  }

  @SkipThrottle()
  @Post(':id/checkout')
  @ApiOperation({ summary: 'Checkout panier' })
  async checkout(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.paniersService.checkoutPanier(req.user.sub, id);

    return sendResponse(res, HttpStatus.OK, true, data, 'Panier checked out');
  }

  // ============================================================================
  // ✅ LEVEL 4: SINGLE-PARAM ROUTES (GET/:id, PATCH/:id, DELETE/:id)
  // ============================================================================
  // These MUST come LAST because they match ANY :id

  @SkipThrottle()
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

  @SkipThrottle()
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

  @SkipThrottle()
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
}
