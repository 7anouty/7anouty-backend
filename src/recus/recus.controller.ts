import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { RecusService } from './recus.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RoleUtilisateur } from '@prisma/client';
import { SendRecuEmailDto } from './dto/send-recu-email.dto';
import { sendResponse } from '../utils/response';

@Controller('recus')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleUtilisateur.GERANT)
export class RecusController {
  constructor(private readonly recusService: RecusService) {}

  @Get()
  async findAll(@Res() res: Response) {
    const data = await this.recusService.findAll();
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.recusService.findOne(id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('export/csv')
  async exportCsv(@Res() res: Response) {
    const { filename, csv } = await this.recusService.exportRecusCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get('export/excel')
  async exportExcel(@Res() res: Response) {
    const { filename, buffer } = await this.recusService.exportRecusExcel();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Get(':id/pdf')
  async getPdf(@Param('id') id: string, @Res() res: Response) {
    const { filename, buffer } = await this.recusService.generateRecuPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Post(':id/email')
  async sendByEmail(
    @Param('id') id: string,
    @Body() dto: SendRecuEmailDto,
    @Res() res: Response,
  ) {
    const data = await this.recusService.sendRecuByEmail(id, dto.email);
    return sendResponse(res, HttpStatus.OK, true, data, 'Recu emailed');
  }
}
