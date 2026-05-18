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
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('ListAchats')
@ApiBearerAuth()
@Controller('list-achats')
@UseGuards(JwtAuthGuard)
export class ListAchatsController {
  constructor(private readonly listAchatsService: ListAchatsService) {}

  @SkipThrottle()
  @Post()
  @ApiOperation({ summary: "Créer une liste d'achats" })
  @ApiBody({ type: CreateListAchatsDto })
  @ApiResponse({
    status: StatusCodes.CREATED,
    description: 'Liste créée',
    schema: {
      example: {
        success: true,
        message: 'List created',
        data: {
          idList: 'cmlist123',
          idClient: 'cmclient123',
          nameList: 'Weekly Groceries', 
          createdAt: '2026-05-18T10:30:00Z', 
          updatedAt: '2026-05-18T10:30:00Z', 
          produits: [],
        },
      },
    },
  })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateListAchatsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.create(req.user.sub, dto);
    return sendResponse(res, StatusCodes.CREATED, true, data, 'List created');
  }

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'Lister mes listes d’achats' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Listes d’achats',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idList: 'cmlist123',
            idClient: 'cmclient123',
            produits: [
              {
                idProduit: 'cmnxx123',
                nomProduit: 'Sardines Fraîches 1kg',
                barcodeP: '6130010000103',
                prixP: 500,
                imageP: 'https://res.cloudinary.com/.../image.png',
                instock: true,
                quantite: 100,
                poids: 1,
                rayon: 'C6',
                categorie: 'VIANDE',
                labelsAlimentaires: ['SANS_GLUTEN'],
                ingredients: ['EAU'],
                vectorEmbeddingsP: [0.27, 0.58, 0.49],
                noteGenerale: 4.3,
              },
            ],
          },
        ],
      },
    },
  })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.listAchatsService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id/products')
  @ApiOperation({ summary: 'Lister les produits d’une liste' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Produits de la liste',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idProduit: 'cmnxx123',
            nomProduit: 'Sardines Fraîches 1kg',
            barcodeP: '6130010000103',
            prixP: 500,
            imageP: 'https://res.cloudinary.com/.../image.png',
            instock: true,
            quantite: 100,
            poids: 1,
            rayon: 'C6',
            categorie: 'VIANDE',
            labelsAlimentaires: ['SANS_GLUTEN'],
            ingredients: ['EAU'],
            vectorEmbeddingsP: [0.27, 0.58, 0.49],
            noteGenerale: 4.3,
          },
        ],
      },
    },
  })
  async listProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.listProducts(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post(':id/products')
  @ApiOperation({ summary: 'Ajouter des produits à la liste' })
  @ApiBody({ type: ListAchatsProductsDto })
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
    @Body() dto: ListAchatsProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.addProducts(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, StatusCodes.OK, true, data, 'Products added');
  }

  @SkipThrottle()
  @Patch(':id/products')
  @ApiOperation({ summary: 'Remplacer les produits de la liste' })
  @ApiBody({ type: ListAchatsProductsDto })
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

  @SkipThrottle()
  @Delete(':id/products')
  @ApiOperation({ summary: 'Retirer des produits de la liste' })
  @ApiBody({ type: ListAchatsProductsDto })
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

  @SkipThrottle()
  @Get(':id')
  @ApiOperation({ summary: 'Récupérer une liste par ID' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Liste trouvée',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idList: 'cmlist123',
          idClient: 'cmclient123',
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
    const data = await this.listAchatsService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Patch(':id')
  @ApiOperation({ summary: 'Mettre à jour une liste' })
  @ApiBody({ type: UpdateListAchatsDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Liste mise à jour',
    schema: {
      example: {
        success: true,
        message: 'List updated',
        data: {
          idList: 'cmlist123',
          idClient: 'cmclient123',
          produits: [],
        },
      },
    },
  })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateListAchatsDto,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.update(req.user.sub, id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'List updated');
  }

  @SkipThrottle()
  @Delete(':id')
  @ApiOperation({ summary: 'Supprimer une liste' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Liste supprimee',
    schema: {
      example: {
        success: true,
        message: 'List deleted',
        data: null,
      },
    },
  })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.listAchatsService.remove(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'List deleted');
  }
}
