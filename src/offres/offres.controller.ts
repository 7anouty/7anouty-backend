import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  Res,
  HttpStatus,
  UploadedFile,
  ParseFilePipeBuilder,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OffresService } from './offres.service';
import { CreateOffreDto } from './dto/create-offre.dto';
import { UpdateOffreDto } from './dto/update-offre.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleUtilisateur } from '@prisma/client';
import { OffreProductsDto } from './dto/offre-products.dto';
import { sendResponse } from '../utils/response';
import { memoryStorage } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('Offres')
@ApiBearerAuth()
@Controller('offres')
@UseGuards(JwtAuthGuard)
export class OffresController {
  constructor(private readonly offresService: OffresService) {}

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'List offers' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idOffre: 'cmoffre123',
            dateDebut: '2026-04-01T00:00:00.000Z',
            dateFin: '2026-04-15T00:00:00.000Z',
            tauxReduction: 10,
            prixPromo: null,
            typeOffre: 'PROMOTION',
          },
        ],
      },
    },
  })
  async findAll(@Res() res: Response) {
    const data = await this.offresService.findAll();
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id')
  @ApiOperation({ summary: 'Get offer by id' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idOffre: 'cmoffre123',
          dateDebut: '2026-04-01T00:00:00.000Z',
          dateFin: '2026-04-15T00:00:00.000Z',
          tauxReduction: 10,
          prixPromo: null,
          typeOffre: 'PROMOTION',
        },
      },
    },
  })
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.offresService.findOne(id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Create offer with products (GERANT)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['titreOffre', 'dateDebut', 'dateFin', 'prixPromo'],
      properties: {
        titreOffre: {
          type: 'string',
          example: 'Promo Ramadan',
        },

        dateDebut: {
          type: 'string',
          format: 'date',
          example: '2026-04-01',
        },

        dateFin: {
          type: 'string',
          format: 'date',
          example: '2026-04-15',
        },

        prixPromo: {
          type: 'number',
          example: 200,
        },

        image: {
          type: 'string',
          format: 'binary',
        },

        productIds: {
          type: 'array',
          items: {
            type: 'string',
          },
          example: ['cmprod123', 'cmprod456'],
        },
      },
    },
  })
  async create(
    @Body() dto: CreateOffreDto,
    @Res() res: Response,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({
          fileType: /(jpg|jpeg|png|webp)$/i,
        })
        .addMaxSizeValidator({
          maxSize: 5 * 1024 * 1024,
        })
        .build({
          fileIsRequired: false,
        }),
    )
    file?: Express.Multer.File,
  ) {
    const data = await this.offresService.create(dto, file);

    return sendResponse(res, HttpStatus.CREATED, true, data, 'Offre created');
  }

  @SkipThrottle()
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Update offer (GERANT)' })
  @ApiBody({ type: UpdateOffreDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateOffreDto,
    @Res() res: Response,
  ) {
    const data = await this.offresService.update(id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Offre updated');
  }

  @SkipThrottle()
  @Patch(':id/image')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Update offer image (GERANT)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  async updateImage(
    @Param('id') id: string,
    @Res() res: Response,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/i })
        .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024 })
        .build({ fileIsRequired: false }),
    )
    file: Express.Multer.File,
  ) {
    const data = await this.offresService.updateOffreImage(id, file);
    return sendResponse(res, HttpStatus.OK, true, data, 'Offre image updated');
  }

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Delete offer (GERANT)' })
  async remove(@Param('id') id: string, @Res() res: Response) {
    const data = await this.offresService.remove(id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Offre deleted');
  }

  @SkipThrottle()
  @Get(':id/products')
  @ApiOperation({ summary: 'List products of offer' })
  async listProducts(@Param('id') id: string, @Res() res: Response) {
    const data = await this.offresService.listProducts(id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Post(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Add products to offer (GERANT)' })
  @ApiBody({ type: OffreProductsDto })
  async addProducts(
    @Param('id') id: string,
    @Body() dto: OffreProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.offresService.addProducts(id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Products added');
  }

  @SkipThrottle()
  @Patch(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Replace products of offer (GERANT)' })
  @ApiBody({ type: OffreProductsDto })
  async replaceProducts(
    @Param('id') id: string,
    @Body() dto: OffreProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.offresService.replaceProducts(id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Products replaced');
  }

  @SkipThrottle()
  @Delete(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Remove products from offer (GERANT)' })
  @ApiBody({ type: OffreProductsDto })
  async removeProducts(
    @Param('id') id: string,
    @Body() dto: OffreProductsDto,
    @Res() res: Response,
  ) {
    const data = await this.offresService.removeProducts(id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Products removed');
  }
}
