import { Injectable, NotFoundException, NotImplementedException } from '@nestjs/common';
import { prisma } from '../prisma.client';
import { CreateRecuDto } from './dto/create-recu.dto';
import { UpdateRecuDto } from './dto/update-recu.dto';
import ExcelJS from 'exceljs';
import {
  toCreateRecuData,
  toRecuResponse,
  toUpdateRecuData,
} from './mappers/recu.mapper';
import { Parser } from 'json2csv';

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

  async exportRecusCsv() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },
    });

    const rows = recus.map((r) => ({
      idRecu: r.idRecu,
      numRecu: r.numRecu,
      idTransaction: r.idTransaction,
      dateR: r.dateR,
      heureR: r.heureR,
      methodeDePaiement: r.methodeDePaiement,
      prix_total: r.prix_total,
    }));

    const fields = [
      'idRecu',
      'numRecu',
      'idTransaction',
      'dateR',
      'heureR',
      'methodeDePaiement',
      'prix_total',
    ];

    const parser = new Parser({ fields });
    const csv = parser.parse(rows);

    const filename = `recus_${new Date().toISOString().slice(0, 10)}.csv`;
    return { filename, csv };
  }

  async exportRecusExcel() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Recus');

    sheet.columns = [
      { header: 'idRecu', key: 'idRecu', width: 20 },
      { header: 'numRecu', key: 'numRecu', width: 20 },
      { header: 'idTransaction', key: 'idTransaction', width: 25 },
      { header: 'dateR', key: 'dateR', width: 15 },
      { header: 'heureR', key: 'heureR', width: 15 },
      { header: 'methodeDePaiement', key: 'methodeDePaiement', width: 20 },
      { header: 'prix_total', key: 'prix_total', width: 12 },
    ];

    recus.forEach((r) => sheet.addRow(r));

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `recus_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return { filename, buffer: Buffer.from(buffer) };
  }

  async generateRecuPdf(_idRecu: string) {
    throw new NotImplementedException(
      'PDF generation will be added after linking Recus to Panier',
    );
  }

  async sendRecuByEmail(_idRecu: string, _email: string) {
    throw new NotImplementedException(
      'Email sending will be added after linking Recus to Panier',
    );
  }
}
