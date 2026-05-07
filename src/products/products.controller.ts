import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseFilePipeBuilder,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-products.dto';
import { ProductsService } from './products.service';
import { ListProductsDto } from './dto/list-product.dto';
import type { UploadedImageFile } from '../types/uploadFile.type';
import { ProductManagementGuard } from './guards/product-management.guard';
import { sendResponse } from '../utils/response';
import { SkipThrottle } from '@nestjs/throttler';
import { RateProductDto } from './dto/rate-product.dto';

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    email: string;
    role: string;
  };
};

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'List products with filters' })
  @ApiQuery({ name: 'categorie', required: false, example: 'VIANDE' })
  @ApiQuery({ name: 'rayon', required: false, example: 'C6' })
  @ApiQuery({ name: 'instock', required: false, example: true })
  @ApiQuery({
    name: 'labelAlimentaire',
    required: false,
    example: 'SANS_GLUTEN',
  })
  @ApiQuery({ name: 'minNoteGenerale', required: false, example: 3 })
  @ApiQuery({ name: 'maxNoteGenerale', required: false, example: 5 })
  @ApiResponse({
    status: 200,
    description: 'Products list',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: [
          {
            idProduit: 'cmnxx123...',
            nomProduit: 'Sardines Fraîches 1kg',
            barcodeP: '6130010000103',
            prixP: 500,
            imageP: 'https://res.cloudinary.com/.../image.png',
            instock: true,
            quantite: 100,
            poids: 1,
            rayon: 'C6',
            categorie: 'VIANDE',
            evenement: 'RAMADAN',
            labelsAlimentaires: ['SANS_GLUTEN'],
            ingredients: ['EAU'],
            vectorEmbeddingsP: [0.27, 0.58, 0.49],
            noteGenerale: 4.3,
          },
        ],
      },
    },
  })
  async findAll(@Query() query: ListProductsDto, @Res() res: Response) {
    const data = await this.productsService.findAll(query);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  @ApiResponse({
    status: 200,
    description: 'Product details',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idProduit: 'cmnxx123...',
          nomProduit: 'Sardines Fraîches 1kg',
          barcodeP: '6130010000103',
          prixP: 500,
          imageP: 'https://res.cloudinary.com/.../image.png',
          instock: true,
          quantite: 100,
          poids: 1,
          rayon: 'C6',
          categorie: 'VIANDE',
          evenement: 'RAMADAN',
          labelsAlimentaires: ['SANS_GLUTEN'],
          ingredients: ['EAU'],
          vectorEmbeddingsP: [0.27, 0.58, 0.49],
          noteGenerale: 4.3,
        },
      },
    },
  })
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.productsService.findOne(id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Post()
  @UseGuards(ProductManagementGuard)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Create product (with optional image upload)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        nomProduit: { type: 'string', example: 'Sardines Fraîches 1kg' },
        barcodeP: { type: 'string', example: '6130010000103' },
        prixP: { type: 'number', example: 500 },
        poids: { type: 'number', example: 1 },
        rayon: { type: 'string', example: 'C6' },
        categorie: { type: 'string', example: 'VIANDE' },
        evenement: { type: 'string', example: 'RAMADAN' },
        instock: { type: 'boolean', example: true },
        quantite: { type: 'number', example: 100 },
        labelsAlimentaires: {
          type: 'array',
          items: { type: 'string' },
          example: ['SANS_GLUTEN'],
        },
        ingredients: {
          type: 'array',
          items: { type: 'string' },
          example: ['EAU'],
        },
        vectorEmbeddingsP: {
          type: 'array',
          items: { type: 'number' },
          example: [0.27, 0.58, 0.49],
        },
        noteGenerale: { type: 'number', example: 4.3 },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Product created',
    schema: {
      example: {
        success: true,
        message: 'Product created',
        data: {
          idProduit: 'cmnxx123...',
          nomProduit: 'Sardines Fraîches 1kg',
          barcodeP: '6130010000103',
          prixP: 500,
          imageP: 'https://res.cloudinary.com/.../image.png',
          instock: true,
          quantite: 100,
          poids: 1,
          rayon: 'C6',
          categorie: 'VIANDE',
          evenement: 'RAMADAN',
          labelsAlimentaires: ['SANS_GLUTEN'],
          ingredients: ['EAU'],
          vectorEmbeddingsP: [0.27, 0.58, 0.49],
          noteGenerale: 4.3,
        },
      },
    },
  })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateProductDto,
    @Res() res: Response,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/i })
        .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024 })
        .build({ fileIsRequired: false }),
    )
    file?: UploadedImageFile,
  ) {
    const data = await this.productsService.create(req.user.sub, dto, file);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Product created');
  }

  @SkipThrottle()
  @Patch(':id')
  @UseGuards(ProductManagementGuard)
  @ApiOperation({ summary: 'Update product by ID' })
  @ApiResponse({
    status: 200,
    description: 'Product updated',
    schema: {
      example: {
        success: true,
        message: 'Product updated',
        data: {
          idProduit: 'cmnxx123...',
          nomProduit: 'Sardines Fraîches 1kg',
          barcodeP: '6130010000103',
          prixP: 500,
          imageP: 'https://res.cloudinary.com/.../image.png',
          instock: true,
          quantite: 100,
          poids: 1,
          rayon: 'C6',
          categorie: 'VIANDE',
          evenement: 'RAMADAN',
          labelsAlimentaires: ['SANS_GLUTEN'],
          ingredients: ['EAU'],
          vectorEmbeddingsP: [0.27, 0.58, 0.49],
          noteGenerale: 4.3,
        },
      },
    },
  })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @Res() res: Response,
  ) {
    const data = await this.productsService.update(req.user.sub, id, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Product updated');
  }

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(ProductManagementGuard)
  @ApiOperation({ summary: 'Delete product by ID' })
  @ApiResponse({
    status: 200,
    description: 'Product deleted',
    schema: {
      example: {
        success: true,
        message: 'Product deleted',
        data: { message: 'Produit deleted successfully' },
      },
    },
  })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.productsService.remove(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data, 'Product deleted');
  }

  @SkipThrottle()
  @Get('export/csv')
  @UseGuards(ProductManagementGuard)
  @ApiOperation({ summary: 'Export products as CSV' })
  async exportCsv(@Query() query: ListProductsDto, @Res() res: Response) {
    const { filename, csv } =
      await this.productsService.exportProductsCsv(query);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @SkipThrottle()
  @Get('export/excel')
  @UseGuards(ProductManagementGuard)
  @ApiOperation({ summary: 'Export products as Excel' })
  async exportExcel(@Query() query: ListProductsDto, @Res() res: Response) {
    const { filename, buffer } =
      await this.productsService.exportProductsExcel(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @SkipThrottle()
  @Post(':id/rate')
  @ApiOperation({ summary: 'Rate a product (clients only)' })
  @ApiBody({ type: RateProductDto })
  @ApiResponse({
    status: 200,
    description: 'Product rated successfully',
    schema: {
      example: {
        success: true,
        message: 'Product rated',
        data: { noteGenerale: 4.2 },
      },
    },
  })
  async rateProduct(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: RateProductDto,
    @Res() res: Response,
  ) {
    const data = await this.productsService.rateProduct(
      req.user.sub,
      id,
      dto.note,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Product rated');
  }

  @SkipThrottle()
@Get('barcode/:barcode')
@ApiOperation({ summary: 'Get product by barcode' })
@ApiResponse({
  status: 200,
  description: 'Product found',
  schema: {
    example: {
      success: true,
      message: 'Operation successful',
      data: {
        idProduit: 'cmnxx123...',
        nomProduit: 'Sardines Fraîches 1kg',
        barcodeP: '6130010000103',
        prixP: 500,
        imageP: 'https://res.cloudinary.com/.../image.png',
        instock: true,
        quantite: 100,
        poids: 1,
        rayon: 'C6',
        categorie: 'VIANDE',
        evenement: 'RAMADAN',
        labelsAlimentaires: ['SANS_GLUTEN'],
        ingredients: ['EAU'],
        vectorEmbeddingsP: [0.27, 0.58, 0.49],
        noteGenerale: 4.3,
      },
    },
  },
})
async findByBarcode(
  @Param('barcode') barcode: string,
  @Res() res: Response,
) {
  const data = await this.productsService.findByBarcode(barcode);

  return sendResponse(res, HttpStatus.OK, true, data);
}
}
