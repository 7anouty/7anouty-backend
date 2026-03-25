import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { CreateRecommandationDto } from './dto/create-recommandation.dto';
import { UpdateRecommandationDto } from './dto/update-recommandation.dto';
import { RecommandationProductsDto } from './dto/recommandation-products.dto';
import {
  toCreateRecommandationData,
  toRecommandationResponse,
  toUpdateRecommandationData,
} from './mappers/recommandation.mapper';
import { toProductResponse } from '../products/mappers/products.mapper';

@Injectable()
export class RecommandationsService {
  private readonly prisma = prisma;

  private async ensureGerant(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { gerant: true },
    });

    if (!user || user.role !== RoleUtilisateur.GERANT || !user.gerant) {
      throw new ForbiddenException('Only gerant can manage recommandations');
    }
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access recommandations');
    }

    return user.client.idClient;
  }

  private async ensureProductsExist(productIds: string[]) {
    const uniqueIds = [...new Set(productIds)];
    const products = await this.prisma.produit.findMany({
      where: { idProduit: { in: uniqueIds } },
      select: { idProduit: true },
    });

    if (products.length !== uniqueIds.length) {
      throw new NotFoundException('One or more products not found');
    }

    return uniqueIds;
  }

  async create(userId: string, dto: CreateRecommandationDto) {
    await this.ensureGerant(userId);

    const client = await this.prisma.client.findUnique({
      where: { idClient: dto.idClient },
    });
    if (!client) throw new NotFoundException('Client not found');

    const dateGeneration = dto.dateGeneration
      ? new Date(dto.dateGeneration)
      : new Date();

    const rec = await this.prisma.recommandation.create({
      data: toCreateRecommandationData(dto, dateGeneration),
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(rec);
  }

  async findAll(userId: string) {
    await this.ensureGerant(userId);

    const recs = await this.prisma.recommandation.findMany({
      orderBy: { dateGeneration: 'desc' },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return recs.map(toRecommandationResponse);
  }

  async findMine(userId: string) {
    const idClient = await this.ensureClient(userId);

    const recs = await this.prisma.recommandation.findMany({
      where: { idClient },
      orderBy: { dateGeneration: 'desc' },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return recs.map(toRecommandationResponse);
  }

  async findOne(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    if (!rec) throw new NotFoundException('Recommandation not found');
    return toRecommandationResponse(rec);
  }

  async update(userId: string, idRec: string, dto: UpdateRecommandationDto) {
    await this.ensureGerant(userId);

    const existing = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!existing) throw new NotFoundException('Recommandation not found');

    const dateGeneration = dto.dateGeneration
      ? new Date(dto.dateGeneration)
      : undefined;

    const updated = await this.prisma.recommandation.update({
      where: { idRec },
      data: toUpdateRecommandationData(dto, dateGeneration),
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(updated);
  }

  async remove(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const deleted = await this.prisma.recommandation.delete({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(deleted);
  }

  async listProducts(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    return rec.recommandationProduits.map((rp) => toProductResponse(rp.produit));
  }

  async addProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    const productIds = await this.ensureProductsExist(dto.productIds);

    await this.prisma.recommandationProduit.createMany({
      data: productIds.map((idProduit) => ({ idRec, idProduit })),
      skipDuplicates: true,
    });

    return this.findOne(userId, idRec);
  }

  async replaceProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    const productIds = await this.ensureProductsExist(dto.productIds);

    await this.prisma.$transaction([
      this.prisma.recommandationProduit.deleteMany({ where: { idRec } }),
      this.prisma.recommandationProduit.createMany({
        data: productIds.map((idProduit) => ({ idRec, idProduit })),
        skipDuplicates: true,
      }),
    ]);

    return this.findOne(userId, idRec);
  }

  async removeProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    await this.prisma.recommandationProduit.deleteMany({
      where: { idRec, idProduit: { in: dto.productIds } },
    });

    return this.findOne(userId, idRec);
  }
}
