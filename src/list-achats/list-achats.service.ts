import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../prisma.client';
import { RoleUtilisateur } from '@prisma/client';
import { CreateListAchatsDto } from './dto/create-list-achats.dto';
import { UpdateListAchatsDto } from './dto/update-list-achats.dto';
import { ListAchatsProductsDto } from './dto/list-achats-products.dto';
import { toListAchatsResponse } from './mappers/list-achats.mapper';
import { toProductResponse } from '../products/mappers/products.mapper';

@Injectable()
export class ListAchatsService {
  private readonly prisma = prisma;

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can manage shopping lists');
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

  private async findListForClient(idList: string, idClient: string) {
    const list = await this.prisma.listAchats.findFirst({
      where: {
        idList,
        clientListAchats: {
          idClient,
        },
      },
      include: { produits: true },
    });

    if (!list) throw new NotFoundException('Liste d’achats not found');
    return list;
  }

  async create(userId: string, dto: CreateListAchatsDto) {
    const idClient = await this.ensureClient(userId);
    const productIds = dto.productIds
      ? await this.ensureProductsExist(dto.productIds)
      : [];

    const list = await this.prisma.listAchats.create({
      data: {
        nameList: dto.nameList || '',
        produits:
          productIds.length > 0
            ? { connect: productIds.map((idProduit) => ({ idProduit })) }
            : undefined,
        clientListAchats: {
          create: { idClient },
        },
      },
      include: { produits: true },
    });

    return toListAchatsResponse(list, idClient);
  }

  async findAll(userId: string) {
    const idClient = await this.ensureClient(userId);

    const lists = await this.prisma.listAchats.findMany({
      where: {
        clientListAchats: {
          idClient,
        },
      },
      include: { produits: true },
      orderBy: { idList: 'desc' },
    });

    return lists.map((l) => toListAchatsResponse(l, idClient));
  }

  async findOne(userId: string, idList: string) {
    const idClient = await this.ensureClient(userId);
    const list = await this.findListForClient(idList, idClient);
    return toListAchatsResponse(list, idClient);
  }

  async update(userId: string, idList: string, dto: UpdateListAchatsDto) {
    const idClient = await this.ensureClient(userId);
    await this.findListForClient(idList, idClient);

    // Build update data
    const updateData: any = {};

    if (dto.nameList !== undefined) {
      updateData.nameList = dto.nameList;
    }

    if (dto.productIds) {
      const productIds = await this.ensureProductsExist(dto.productIds);
      updateData.produits = {
        set: productIds.map((idProduit) => ({ idProduit })),
      };
    }

    // If nothing to update, just return current list
    if (Object.keys(updateData).length === 0) {
      const list = await this.findListForClient(idList, idClient);
      return toListAchatsResponse(list, idClient);
    }

    const updated = await this.prisma.listAchats.update({
      where: { idList },
      data: updateData,
      include: { produits: true },
    });

    return toListAchatsResponse(updated, idClient);
  }

  async remove(userId: string, idList: string) {
    const idClient = await this.ensureClient(userId);
    await this.findListForClient(idList, idClient);

    await this.prisma.listAchats.delete({ where: { idList } });
    return { message: 'Liste d’achats deleted successfully' };
  }

  async listProducts(userId: string, idList: string) {
    const idClient = await this.ensureClient(userId);
    const list = await this.findListForClient(idList, idClient);

    return list.produits.map(toProductResponse);
  }

  async addProducts(
    userId: string,
    idList: string,
    dto: ListAchatsProductsDto,
  ) {
    const idClient = await this.ensureClient(userId);
    const list = await this.findListForClient(idList, idClient);

    const productIds = await this.ensureProductsExist(dto.productIds);
    const existing = new Set(list.produits.map((p) => p.idProduit));
    const newIds = productIds.filter((id) => !existing.has(id));

    if (newIds.length === 0) {
      return toListAchatsResponse(list, idClient);
    }

    const updated = await this.prisma.listAchats.update({
      where: { idList },
      data: {
        produits: { connect: newIds.map((idProduit) => ({ idProduit })) },
      },
      include: { produits: true },
    });

    return toListAchatsResponse(updated, idClient);
  }

  async replaceProducts(
    userId: string,
    idList: string,
    dto: ListAchatsProductsDto,
  ) {
    const idClient = await this.ensureClient(userId);
    await this.findListForClient(idList, idClient);

    const productIds = await this.ensureProductsExist(dto.productIds);

    const updated = await this.prisma.listAchats.update({
      where: { idList },
      data: {
        produits: { set: productIds.map((idProduit) => ({ idProduit })) },
      },
      include: { produits: true },
    });

    return toListAchatsResponse(updated, idClient);
  }

  async removeProducts(
    userId: string,
    idList: string,
    dto: ListAchatsProductsDto,
  ) {
    const idClient = await this.ensureClient(userId);
    const list = await this.findListForClient(idList, idClient);

    const productIds = await this.ensureProductsExist(dto.productIds);

    const existingIds = new Set(list.produits.map((p) => p.idProduit));
    const missing = productIds.filter((id) => !existingIds.has(id));

    if (missing.length > 0) {
      throw new NotFoundException('Product not found in list');
    }

    const updated = await this.prisma.listAchats.update({
      where: { idList },
      data: {
        produits: {
          disconnect: productIds.map((idProduit) => ({ idProduit })),
        },
      },
      include: { produits: true },
    });

    return toListAchatsResponse(updated, idClient);
  }
}
