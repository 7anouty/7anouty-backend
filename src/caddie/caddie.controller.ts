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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('Caddie')
@ApiBearerAuth()
@Controller('caddies')
@UseGuards(JwtAuthGuard)
export class CaddiesController {
  constructor(private readonly caddiesService: CaddiesService) {}

  @SkipThrottle()
  @Get('me')
  @ApiOperation({ summary: 'Récupérer mon caddie en cours' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Caddie du client',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idCaddie: 'cmcad123',
          dateCreation: '2026-03-26T00:00:00.000Z',
          idClient: 'cmclient123',
        },
      },
    },
  })
  async myCaddie(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.getMyCaddie(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post(':id/use')
  @ApiOperation({ summary: 'Assigner un caddie au client' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Caddie assigné',
    schema: {
      example: {
        success: true,
        message: 'Caddie assigned',
        data: {
          idCaddie: 'cmcad123',
          dateCreation: '2026-03-26T00:00:00.000Z',
          idClient: 'cmclient123',
        },
      },
    },
  })
  async useCaddie(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.useCaddie(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie assigned');
  }

  @SkipThrottle()
  @Delete(':id/use')
  @ApiOperation({ summary: 'Libérer un caddie' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Caddie libéré',
    schema: {
      example: {
        success: true,
        message: 'Caddie released',
        data: {
          idCaddie: 'cmcad123',
          dateCreation: '2026-03-26T00:00:00.000Z',
          idClient: null,
        },
      },
    },
  })
  async releaseCaddie(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.releaseCaddie(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie released');
  }

  @SkipThrottle()
  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Lister tous les caddies (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Liste des caddies',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idCaddie: 'cmcad123',
            dateCreation: '2026-03-26T00:00:00.000Z',
            idClient: 'cmclient123',
          },
          {
            idCaddie: 'cmcad124',
            dateCreation: '2026-03-26T00:00:00.000Z',
            idClient: null,
          },
        ],
      },
    },
  })
  async findAll(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.findAll(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Créer un caddie (GERANT)' })
  @ApiResponse({
    status: StatusCodes.CREATED,
    description: 'Caddie créé',
    schema: {
      example: {
        success: true,
        message: 'Caddie created',
        data: {
          idCaddie: 'cmcad125',
          dateCreation: '2026-03-26T00:00:00.000Z',
          idClient: null,
        },
      },
    },
  })
  async create(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.caddiesService.create(req.user.sub);
    return sendResponse(res, StatusCodes.CREATED, true, data, 'Caddie created');
  }

  @SkipThrottle()
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Récupérer un caddie par ID (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Caddie trouvé',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idCaddie: 'cmcad123',
          dateCreation: '2026-03-26T00:00:00.000Z',
          idClient: 'cmclient123',
        },
      },
    },
  })
  async findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.findOne(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Supprimer un caddie (GERANT)' })
  @ApiResponse({
    status: StatusCodes.OK,
    description: 'Caddie supprimé',
    schema: {
      example: {
        success: true,
        message: 'Caddie deleted',
        data: null,
      },
    },
  })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.caddiesService.remove(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Caddie deleted');
  }
}
