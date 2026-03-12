import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '../prisma.client';
import { CreateRecuDto } from './dto/create-recu.dto';
import { UpdateRecuDto } from './dto/update-recu.dto';
import { toCreateRecuData, toRecuResponse, toUpdateRecuData } from './mappers/recu.mapper';

@Injectable()
export class RecusService {
  private readonly prisma = prisma;

  async create(dto: CreateRecuDto) {
    const recu = await this.prisma.recu.create({
      data: toCreateRecuData(dto),
    });
    return toRecuResponse(recu);
  }

  async findAll() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },
    });
    return recus.map(toRecuResponse);
  }

  async findOne(idRecu: string) {
    const recu = await this.prisma.recu.findUnique({
      where: { idRecu },
    });
    if (!recu) throw new NotFoundException('Recu not found');
    return toRecuResponse(recu);
  }

  async update(idRecu: string, dto: UpdateRecuDto) {
    const recu = await this.prisma.recu.update({
      where: { idRecu },
      data: toUpdateRecuData(dto),
    });
    return toRecuResponse(recu);
  }

  async remove(idRecu: string) {
    const recu = await this.prisma.recu.findUnique({
      where: { idRecu },
    });

    if (!recu) throw new NotFoundException('Recu not found');

    await this.prisma.recu.delete({
      where: { idRecu },
    });

    return { message: 'Recu deleted successfully' };
  }
}
