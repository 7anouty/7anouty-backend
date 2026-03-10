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
} from '@nestjs/common';
import type { Response as ExpressResponse } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-products.dto';
import { ProductsService } from './products.service';
import { ListProductsDto } from './dto/list-product.dto';
import type { UploadedImageFile } from '../types/uploadFile.type';
import { ProductManagementGuard } from './guards/product-management.guard';


type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    email: string;
    role: string;
  };
};

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async findAll(@Query() query: ListProductsDto) {
    return this.productsService.findAll(query);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  @UseGuards(ProductManagementGuard)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateProductDto,
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/i })
        .addMaxSizeValidator({ maxSize: 5 * 1024 * 1024 })
        .build({ fileIsRequired: false }),
    )
    file?: UploadedImageFile,
  ) {
    return this.productsService.create(req.user.sub, dto, file);
  }

  @Patch(':id')
  @UseGuards(ProductManagementGuard)
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(req.user.sub, id, dto);
  }

  @Delete(':id')
  @UseGuards(ProductManagementGuard)
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.productsService.remove(req.user.sub, id);
  }

  @Get('export/csv')
  @UseGuards(ProductManagementGuard)
  async exportCsv(@Query() query: ListProductsDto, @Res() res: ExpressResponse) {
    const { filename, csv } =
      await this.productsService.exportProductsCsv(query);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get('export/excel')
  @UseGuards(ProductManagementGuard)
  async exportExcel(@Query() query: ListProductsDto, @Res() res: ExpressResponse) {
    const { filename, buffer } =
      await this.productsService.exportProductsExcel(query);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
