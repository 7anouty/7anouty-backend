import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../prisma.client';
import { CreateOffreDto } from './dto/create-offre.dto';
import { UpdateOffreDto } from './dto/update-offre.dto';
import {
  toCreateOffreData,
  toOffreResponse,
  toUpdateOffreData,
} from './mappers/offre.mapper';
import { toProductResponse } from '../products/mappers/products.mapper';
import { OffreProductsDto } from './dto/offre-products.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

@Injectable()
export class OffresService {
  private readonly prisma = prisma;

  constructor(private readonly cloudinaryService: CloudinaryService) {}

  // =========================
  // CREATE OFFRE (FIXED)
  // =========================
  async create(dto: CreateOffreDto, file?: Express.Multer.File) {
    const dateDebut = new Date(dto.dateDebut);
    const dateFin = new Date(dto.dateFin);

    if (dateFin < dateDebut) {
      throw new BadRequestException('dateFin must be after dateDebut');
    }

    if (dto.tauxReduction === undefined && dto.prixPromo === undefined) {
      throw new BadRequestException('tauxReduction or prixPromo is required');
    }

    const imageUrl = file
      ? (await this.cloudinaryService.uploadProductImage(file)).url
      : (dto.offreImg ?? null);

    // 1. Create offer first (temporary ancienPrix = 0)
    const offre = await this.prisma.offre.create({
      data: {
        ...toCreateOffreData(dto, dateDebut, dateFin),
        offreImg: imageUrl,
        ancienPrix: 0,
      },
    });

    let ancienPrix = 0;

    // 2. If products provided → fetch & validate
    if (dto.produits?.length) {
      const products = await this.prisma.produit.findMany({
        where: { idProduit: { in: dto.produits } },
        select: { idProduit: true, prixP: true },
      });

      if (products.length !== dto.produits.length) {
        throw new BadRequestException('One or more products not found');
      }

      // 3. compute total price
      ancienPrix = products.reduce((sum, p) => sum + p.prixP, 0);

      // 4. link products
      await this.prisma.produitOffre.createMany({
        data: dto.produits.map((idProduit) => ({
          idOffre: offre.idOffre,
          idProduit,
        })),
      });
    }

    // 5. update offer with computed price
    const finalOffre = await this.prisma.offre.update({
      where: { idOffre: offre.idOffre },
      data: { ancienPrix },
      include: {
        produitOffres: {
          include: { produit: true },
        },
      },
    });

    return toOffreResponse(finalOffre);
  }

  // =========================
  // GET ALL
  // =========================
  async findAll() {
    const offres = await this.prisma.offre.findMany({
      orderBy: { dateDebut: 'desc' },
      include: {
        produitOffres: {
          include: { produit: true },
        },
      },
    });

    return offres.map(toOffreResponse);
  }

  // =========================
  // GET ONE
  // =========================
  async findOne(idOffre: string) {
    const offre = await this.prisma.offre.findUnique({
      where: { idOffre },
      include: {
        produitOffres: {
          include: { produit: true },
        },
      },
    });

    if (!offre) throw new NotFoundException('Offre not found');

    return toOffreResponse(offre);
  }

  // =========================
  // UPDATE
  // =========================
  async update(idOffre: string, dto: UpdateOffreDto) {
    const existing = await this.prisma.offre.findUnique({
      where: { idOffre },
    });

    if (!existing) throw new NotFoundException('Offre not found');

    const dateDebut = dto.dateDebut
      ? new Date(dto.dateDebut)
      : existing.dateDebut;

    const dateFin = dto.dateFin ? new Date(dto.dateFin) : existing.dateFin;

    if (dateFin < dateDebut) {
      throw new BadRequestException('dateFin must be after dateDebut');
    }

    const updated = await this.prisma.offre.update({
      where: { idOffre },
      data: toUpdateOffreData(
        dto,
        dto.dateDebut ? dateDebut : undefined,
        dto.dateFin ? dateFin : undefined,
      ),
      include: {
        produitOffres: {
          include: { produit: true },
        },
      },
    });

    return toOffreResponse(updated);
  }

  // =========================
  // DELETE
  // =========================
  async remove(idOffre: string) {
    const existing = await this.prisma.offre.findUnique({
      where: { idOffre },
    });

    if (!existing) throw new NotFoundException('Offre not found');

    const offre = await this.prisma.offre.delete({
      where: { idOffre },
    });

    return toOffreResponse(offre);
  }

  // =========================
  // ADD PRODUCTS
  // =========================
  async addProducts(idOffre: string, dto: OffreProductsDto) {
    const products = await this.prisma.produit.findMany({
      where: { idProduit: { in: dto.productIds } },
      select: { idProduit: true },
    });

    if (products.length !== dto.productIds.length) {
      throw new BadRequestException('One or more products not found');
    }

    await this.prisma.produitOffre.createMany({
      data: dto.productIds.map((idProduit) => ({
        idOffre,
        idProduit,
      })),
      skipDuplicates: true,
    });

    return { message: 'Products linked to offre' };
  }

  // =========================
  // REPLACE PRODUCTS
  // =========================
  async replaceProducts(idOffre: string, dto: OffreProductsDto) {
    const products = await this.prisma.produit.findMany({
      where: { idProduit: { in: dto.productIds } },
      select: { idProduit: true },
    });

    if (products.length !== dto.productIds.length) {
      throw new BadRequestException('One or more products not found');
    }

    await this.prisma.$transaction([
      this.prisma.produitOffre.deleteMany({ where: { idOffre } }),
      this.prisma.produitOffre.createMany({
        data: dto.productIds.map((idProduit) => ({
          idOffre,
          idProduit,
        })),
        skipDuplicates: true,
      }),
    ]);

    return { message: 'Offre products replaced' };
  }

  // =========================
  // REMOVE PRODUCTS
  // =========================
  async removeProducts(idOffre: string, dto: OffreProductsDto) {
    await this.prisma.produitOffre.deleteMany({
      where: {
        idOffre,
        idProduit: { in: dto.productIds },
      },
    });

    return { message: 'Products unlinked from offre' };
  }

  // =========================
  // LIST PRODUCTS
  // =========================
  async listProducts(idOffre: string) {
    const links = await this.prisma.produitOffre.findMany({
      where: { idOffre },
      include: { produit: true },
    });

    return links.map((l) => toProductResponse(l.produit));
  }

  // =========================
  // UPDATE IMAGE
  // =========================
  async updateOffreImage(idOffre: string, file: Express.Multer.File) {
    const offre = await this.prisma.offre.findUnique({
      where: { idOffre },
    });

    if (!offre) throw new NotFoundException('Offre not found');

    const { url } = await this.cloudinaryService.uploadProductImage(file);

    return this.prisma.offre.update({
      where: { idOffre },
      data: { offreImg: url },
    });
  }
}