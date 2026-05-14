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
import { PushService } from '../push/push.service';

@Injectable()
export class OffresService {
  private readonly prisma = prisma;

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly pushService: PushService,
  ) {}

  // =========================
  // CREATE OFFRE (FIXED)
  // =========================
  async create(dto: CreateOffreDto, file?: Express.Multer.File) {
    const dateDebut = new Date(dto.dateDebut);
    const dateFin = new Date(dto.dateFin);

    if (dateFin < dateDebut) {
      throw new BadRequestException('dateFin must be after dateDebut');
    }

    if (dto.prixPromo === undefined) {
      throw new BadRequestException('prixPromo is required');
    }

    const imageUrl = file
      ? (await this.cloudinaryService.uploadProductImage(file)).url
      : null;

    const offre = await this.prisma.offre.create({
      data: {
        ...toCreateOffreData(dto, dateDebut, dateFin),
        offreImg: imageUrl,
        ancienPrix: 0,
        tauxReduction: 0,
      },
    });

    let ancienPrix = 0;
    let tauxReduction = 0;

    if (dto.productIds?.length) {
      const products = await this.prisma.produit.findMany({
        where: { idProduit: { in: dto.productIds } },
        select: { idProduit: true, prixP: true },
      });
      console.log(dto.productIds);

      if (products.length !== dto.productIds.length) {
        throw new BadRequestException('One or more products not found');
      }

      ancienPrix = products.reduce((sum, p) => sum + p.prixP, 0);

      tauxReduction =
        ancienPrix > 0
          ? Math.round(((ancienPrix - dto.prixPromo) / ancienPrix) * 100)
          : 0;

      if (tauxReduction < 0) {
        throw new BadRequestException(
          'prixPromo cannot be greater than original price',
        );
      }

      await this.prisma.produitOffre.createMany({
        data: dto.productIds.map((idProduit) => ({
          idOffre: offre.idOffre,
          idProduit,
        })),
      });
    }

    const finalOffre = await this.prisma.offre.update({
      where: { idOffre: offre.idOffre },
      data: {
        ancienPrix,
        tauxReduction,
      },
      include: {
        produitOffres: {
          include: { produit: true },
        },
      },
    });

    // Fire push notification to all clients — non-blocking
    this.pushService
      .sendOffreNotification(finalOffre.titreOffre, finalOffre.idOffre)
      .catch(() => {}); // never fail the request if push fails

    return toOffreResponse(finalOffre);
  }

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
