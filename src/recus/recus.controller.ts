import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { RecusService } from './recus.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleUtilisateur } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Parser } from 'json2csv';
import { prisma } from '../prisma.client';

@Controller('recus')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleUtilisateur.GERANT)
export class RecusController {
  constructor(private readonly recusService: RecusService) {}

  @Get()
  async findAll() {
    return this.recusService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.recusService.findOne(id);
  }

  @Get('export/csv')
  async exportRecusCsv(): Promise<{ filename: string; csv: string }> {
    const recus = await prisma.recu.findMany({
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

  async exportRecusExcel(): Promise<{ filename: string; buffer: Buffer }> {
    const recus = await prisma.recu.findMany({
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
}
