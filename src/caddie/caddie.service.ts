import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../prisma.client';
import { RoleUtilisateur } from '@prisma/client';
import { toCaddieResponse } from './mappers/caddie.mapper';

@Injectable()
export class CaddiesService {
  private readonly prisma = prisma;

  private async ensureGerant(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { gerant: true },
    });

    if (!user || user.role !== RoleUtilisateur.GERANT || !user.gerant) {
      throw new ForbiddenException('Only gerant can manage caddies');
    }
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can use caddies');
    }

    return user.client.idClient;
  }

  private async getCaddieWithClient(idCaddie: string) {
    const caddie = await this.prisma.caddie.findUnique({
      where: { idCaddie },
      include: { clientCaddies: true },
    });

    if (!caddie) throw new NotFoundException('Caddie not found');

    return toCaddieResponse(
      caddie,
      caddie.clientCaddies[0]?.idClient ?? null,
    );
  }

  async create(userId: string) {
    await this.ensureGerant(userId);

    const caddie = await this.prisma.caddie.create({
      data: {},
    });

    return toCaddieResponse(caddie, null);
  }

  async findAll(userId: string) {
    await this.ensureGerant(userId);

    const caddies = await this.prisma.caddie.findMany({
      include: { clientCaddies: true },
      orderBy: { dateCreation: 'desc' },
    });

    return caddies.map((c) =>
      toCaddieResponse(c, c.clientCaddies[0]?.idClient ?? null),
    );
  }

  async findOne(userId: string, idCaddie: string) {
    await this.ensureGerant(userId);
    return this.getCaddieWithClient(idCaddie);
  }

  async remove(userId: string, idCaddie: string) {
    await this.ensureGerant(userId);

    const caddie = await this.prisma.caddie.findUnique({
      where: { idCaddie },
      include: { clientCaddies: true, panier: true },
    });

    if (!caddie) throw new NotFoundException('Caddie not found');

    if (caddie.clientCaddies.length > 0 || caddie.panier) {
      throw new BadRequestException('Caddie is in use');
    }

    await this.prisma.caddie.delete({ where: { idCaddie } });
    return { message: 'Caddie deleted successfully' };
  }

  async useCaddie(userId: string, idCaddie: string) {
    const idClient = await this.ensureClient(userId);

    const caddie = await this.prisma.caddie.findUnique({
      where: { idCaddie },
    });
    if (!caddie) throw new NotFoundException('Caddie not found');

    await this.prisma.$transaction([
      this.prisma.clientCaddie.deleteMany({ where: { idClient } }),
      this.prisma.clientCaddie.deleteMany({ where: { idCaddie } }),
      this.prisma.clientCaddie.create({ data: { idClient, idCaddie } }),
    ]);

    return this.getCaddieWithClient(idCaddie);
  }

  async releaseCaddie(userId: string, idCaddie: string) {
    const idClient = await this.ensureClient(userId);

    const deleted = await this.prisma.clientCaddie.deleteMany({
      where: { idClient, idCaddie },
    });

    if (deleted.count === 0) {
      throw new NotFoundException('Caddie usage not found');
    }

    return this.getCaddieWithClient(idCaddie);
  }

  async getMyCaddie(userId: string) {
    const idClient = await this.ensureClient(userId);

    const link = await this.prisma.clientCaddie.findFirst({
      where: { idClient },
    });

    if (!link) return null;

    return this.getCaddieWithClient(link.idCaddie);
  }
}
