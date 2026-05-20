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
import { RecommendationTriggerDto } from './dto/recommendation-trigger.dto';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';
import { RecommendationResultDto } from './dto/recommendation-result.dto';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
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

  // ============================================================================
  // ✅ LEVEL 1: EXACT STATIC ROUTES (POST /trigger, GET /me)
  // ============================================================================

  @SkipThrottle()
  @Post('trigger')
  @ApiOperation({
    summary:
      'Trigger recommendations on client open/connect and basket add/remove',
  })
  @ApiBody({ type: RecommendationTriggerDto })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Fresh top-k recommendations for the current client session',
    type: RecommendationResultDto,
  })
  async trigger(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecommendationTriggerDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.triggerRecommendation(req.user.sub, dto);

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Recommendations generated',
    );
  }

  // ============================================================================
  // ✅ LEVEL 2: SPECIFIC MULTI-PART ROUTES
  // ============================================================================
  // CRITICAL: /trigger/panier/:idPanier MUST come before /:id
  // Otherwise, "trigger" gets matched as :id and fails with 404

  @SkipThrottle()
  @Get('trigger/panier/:idPanier')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Get diverse recommendations for panier (1 similar + 4 diverse)',
  })
  @ApiQuery({
    name: 'active_event',
    required: false,
    example: 'ramadan',
  })
  @ApiQuery({
    name: 'active_season',
    required: false,
    example: 'summer',
  })
  @ApiQuery({
    name: 'client_allergies',
    required: false,
    example: 'gluten,lactose',
  })
  @ApiQuery({
    name: 'recent_purchase_ids',
    required: false,
    example: 'cmprod1,cmprod2',
  })
  @ApiQuery({
    name: 'k',
    required: false,
    example: 30,
  })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Carousel (5 diverse) + detail (20) recommendations',
  })
  async triggerForPanier(
    @Req() req: AuthenticatedRequest,
    @Param('idPanier') idPanier: string,
    @Query() query: RecommendationQueryDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.buildTriggeredRecommendationForPanier(
      req.user.sub,
      idPanier,
      query,
    );

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Diverse recommendations generated',
    );
  }

  // ============================================================================
  // ✅ LEVEL 3: EXACT STATIC ROUTES (GET /me, GET /client/:client_id)
  // ============================================================================
  // /me comes before /client/:client_id to avoid matching /me as /:client_id

  @SkipThrottle()
  @Get('me')
  @ApiOperation({
    summary: 'Lister les recommandations du client connecté',
  })
  async myRecs(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findMine(req.user.sub);

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  /**
   * IMPORTANT:
   * Changed from @Get(':client_id')
   * to avoid route conflicts with:
   * - /me
   * - /:id
   * - /:id/products
   */
  @SkipThrottle()
  @Get('client/:client_id')
  @ApiOperation({
    summary:
      'Get cached or fresh recommendations for authenticated client session',
  })
  @ApiQuery({
    name: 'basket_ids',
    required: false,
    example: 'cmprod1,cmprod2',
  })
  @ApiQuery({
    name: 'active_event',
    required: false,
    example: 'ramadan',
  })
  @ApiQuery({
    name: 'active_season',
    required: false,
    example: 'summer',
  })
  @ApiQuery({
    name: 'client_allergies',
    required: false,
    example: 'gluten,lactose',
  })
  @ApiQuery({
    name: 'recent_purchase_ids',
    required: false,
    example: 'cmprod8,cmprod9',
  })
  @ApiQuery({
    name: 'k',
    required: false,
    example: 7,
  })
  async getClientRecommendations(
    @Req() req: AuthenticatedRequest,
    @Param('client_id') clientId: string,
    @Query() query: RecommendationQueryDto,
    @Res() res: Response,
  ) {
    const data = await this.recService.getClientRecommendations(
      req.user.sub,
      clientId,
      query,
    );

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  // ============================================================================
  // ✅ LEVEL 4: TWO-PART PARAMETERIZED ROUTES (/:id/products before /:id)
  // ============================================================================

  /**
   * IMPORTANT:
   * More specific route FIRST (/:id/products before /:id)
   */
  @SkipThrottle()
  @Get(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Lister les produits d une recommandation (GERANT)',
  })
  async listProducts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.listProducts(req.user.sub, id);

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  // ============================================================================
  // ✅ LEVEL 5: SINGLE-PARAM ROUTES (GET/:id comes after /:id/products)
  // ============================================================================

  @SkipThrottle()
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Récupérer une recommandation (GERANT)',
  })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.recService.findOne(req.user.sub, id);

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  // ============================================================================
  // ✅ LEVEL 6: COLLECTION ROUTES (GET / is last)
  // ============================================================================
  // This is the most generic, so it comes LAST

  @SkipThrottle()
  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Lister toutes les recommandations (GERANT)',
  })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.recService.findAll(req.user.sub);

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  // ============================================================================
  // ✅ LEVEL 7: CREATE/UPDATE/DELETE (POST, PATCH, DELETE on collection)
  // ============================================================================

  @SkipThrottle()
  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Créer une recommandation (GERANT)',
  })
  @ApiBody({ type: CreateRecommandationDto })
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
  @ApiOperation({
    summary: 'Mettre à jour une recommandation (GERANT)',
  })
  @ApiBody({ type: UpdateRecommandationDto })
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
  @ApiOperation({
    summary: 'Supprimer une recommandation (GERANT)',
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

  // ============================================================================
  // ✅ LEVEL 8: PRODUCT MANAGEMENT (/:id/products sub-routes)
  // ============================================================================

  @SkipThrottle()
  @Post(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({
    summary: 'Ajouter des produits (GERANT)',
  })
  @ApiBody({ type: RecommandationProductsDto })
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
  @ApiOperation({
    summary: 'Remplacer les produits (GERANT)',
  })
  @ApiBody({ type: RecommandationProductsDto })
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
  @ApiOperation({
    summary: 'Retirer des produits (GERANT)',
  })
  @ApiBody({ type: RecommandationProductsDto })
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