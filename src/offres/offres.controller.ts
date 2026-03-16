import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { OffresService } from './offres.service';
import { CreateOffreDto } from './dto/create-offre.dto';
import { UpdateOffreDto } from './dto/update-offre.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleUtilisateur } from '@prisma/client';
import { OffreProductsDto } from './dto/offre-products.dto';

@Controller('offres')
@UseGuards(JwtAuthGuard)
export class OffresController {
  constructor(private readonly offresService: OffresService) {}

  @Get()
  async findAll() {
    return this.offresService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.offresService.findOne(id);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async create(@Body() dto: CreateOffreDto) {
    return this.offresService.create(dto);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async update(@Param('id') id: string, @Body() dto: UpdateOffreDto) {
    return this.offresService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async remove(@Param('id') id: string) {
    return this.offresService.remove(id);
  }

  @Get(':id/products')
  async listProducts(@Param('id') id: string) {
    return this.offresService.listProducts(id);
  }

  @Post(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async addProducts(@Param('id') id: string, @Body() dto: OffreProductsDto) {
    return this.offresService.addProducts(id, dto);
  }

  @Patch(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async replaceProducts(
    @Param('id') id: string,
    @Body() dto: OffreProductsDto,
  ) {
    return this.offresService.replaceProducts(id, dto);
  }

  @Delete(':id/products')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async removeProducts(@Param('id') id: string, @Body() dto: OffreProductsDto) {
    return this.offresService.removeProducts(id, dto);
  }
}
