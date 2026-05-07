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
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('Recommandations')
@ApiBearerAuth()
@Controller('recommandations')
@UseGuards(JwtAuthGuard)
export class RecommandationsController {
  constructor(private readonly recService: RecommandationsService) {}

  @SkipThrottle()
  @Get('me')
  @ApiOperation({ summary: 'Lister les recommandations du client connecté' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Recommandations du client',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idRec: 'cmrec123',
            idClient: 'cmclient123',
            scoreAffinite: 0.86,
            dateGeneration: '2026-03-26T00:00:00.000Z',
            estConsulte: false,
            summary: 'Produits conseillés selon vos achats.',
            produits: [
              {
                idProduit: 'cmprod123',
                nomProduit: 'Sardines Fraiches 1kg',
                barcodeP: '6130010000103',
                prixP: 500,
                imageP: 'https://res.cloudinary.com/xxx/sardines.png',
              },
            ],
          },
        ],
      },
    },
  })
  async myRecs(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findMine(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Lister toutes les recommandations (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Liste des recommandations',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idRec: 'cmrec123',
            idClient: 'cmclient123',
            scoreAffinite: 0.86,
            dateGeneration: '2026-03-26T00:00:00.000Z',
            estConsulte: false,
            summary: 'Produits conseillés selon vos achats.',
            produits: [],
          },
        ],
      },
    },
  })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Récupérer une recommandation (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Recommandation trouvée',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idRec: 'cmrec123',
          idClient: 'cmclient123',
          scoreAffinite: 0.86,
          dateGeneration: '2026-03-26T00:00:00.000Z',
          estConsulte: false,
          summary: 'Produits conseillés selon vos achats.',
          produits: [],
        },
      },
    },
  })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Créer une recommandation (GERANT)' })
  @ApiBody({ type: CreateRecommandationDto })
  @ApiResponse({
    status: StatusCodes.CREATED,
    description: 'Recommandation créée',
    schema: {
      example: {
        success: true,
        message: 'Recommandation created',
        data: {
          idRec: 'cmrec123',
          idClient: 'cmclient123',
          scoreAffinite: 0.86,
          dateGeneration: '2026-03-26T00:00:00.000Z',
          estConsulte: false,
          summary: 'Produits conseillés selon vos achats.',
          produits: [],
        },
      },
    },
  })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateRecommandationDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.create(req.user.sub, dto);
    return sendResponse(
      res,
      StatusCodes.CREATED,
      true,
      data,
      'Recommandation created',
    );
  }

  @SkipThrottle()
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Mettre à jour une recommandation (GERANT)' })
  @ApiBody({ type: UpdateRecommandationDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Recommandation mise à jour',
    schema: {
      example: {
        success: true,
        message: 'Recommandation updated',
        data: {
          idRec: 'cmrec123',
          idClient: 'cmclient123',
          scoreAffinite: 0.92,
          dateGeneration: '2026-03-26T00:00:00.000Z',
          estConsulte: true,
          summary: 'Recommandation mise à jour.',
          produits: [],
        },
      },
    },
  })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateRecommandationDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.update(req.user.sub, id, dto);
    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Recommandation updated',
    );
  }

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Supprimer une recommandation (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Recommandation supprimée',
    schema: {
      example: { success: true, message: 'Recommandation deleted', data: null },
    },
  })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.remove(req.user.sub, id);
    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Recommandation deleted',
    );
  }

  @SkipThrottle()
  @Get(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Lister les produits d’une recommandation (GERANT)',
  })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Produits liés',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: ['cmprod123', 'cmprod456'],
      },
    },
  })
  async listProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.listProducts(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Ajouter des produits (GERANT)' })
  @ApiBody({ type: RecommandationProductsDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Produits ajoutés',
    schema: {
      example: {
        success: true,
        message: 'Products added',
        data: ['cmprod123', 'cmprod456'],
      },
    },
  })
  async addProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RecommandationProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.addProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products added');
  }

  @SkipThrottle()
  @Patch(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Remplacer les produits (GERANT)' })
  @ApiBody({ type: RecommandationProductsDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Produits remplacés',
    schema: {
      example: {
        success: true,
        message: 'Products replaced',
        data: ['cmprod123'],
      },
    },
  })
  async replaceProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RecommandationProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.replaceProducts(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Products replaced');
  }

  @SkipThrottle()
  @Delete(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Retirer des produits (GERANT)' })
  @ApiBody({ type: RecommandationProductsDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Produits retirés',
    schema: {
      example: {
        success: true,
        message: 'Products removed',
        data: ['cmprod123'],
      },
    },
  })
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
