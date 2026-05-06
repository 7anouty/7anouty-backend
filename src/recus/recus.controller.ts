import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RoleUtilisateur } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { sendResponse } from '../utils/response';
import { SendRecuEmailDto } from './dto/send-recu-email.dto';
import { RecusService } from './recus.service';

type AuthenticatedRequest = Request & { user: { sub: string } };

@ApiTags('Recus')
@ApiBearerAuth()
@Controller('recus')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleUtilisateur.GERANT)
export class RecusController {
  constructor(private readonly recusService: RecusService) {}
  @Get()
  @ApiOperation({ summary: 'List all receipts' })
  async findAll(@Res() res: Response) {
    const data = await this.recusService.findAll();
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('export/csv')
  @ApiOperation({ summary: 'Export receipts as CSV' })
  async exportCsv(@Res() res: Response) {
    const { filename, csv } = await this.recusService.exportRecusCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get('export/excel')
  @ApiOperation({ summary: 'Export receipts as Excel' })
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
  @ApiOperation({ summary: 'Download receipt PDF' })
  async getPdf(@Param('id') id: string, @Res() res: Response) {
    const { filename, buffer } = await this.recusService.generateRecuPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Post(':id/email')
  @ApiOperation({ summary: 'Send receipt by email' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Recu emailed',
        data: { message: 'Recu sent by email' },
      },
    },
  })
  async sendByEmail(
    @Param('id') id: string,
    @Body() dto: SendRecuEmailDto,
    @Res() res: Response,
  ) {
    const data = await this.recusService.sendRecuByEmail(id, dto.email);
    return sendResponse(res, HttpStatus.OK, true, data, 'Recu emailed');
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get receipt by id' })
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.recusService.findOne(id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post(':idRecu/email')
  @ApiOperation({
    summary: 'Send current client receipt (by recu) to their own email',
  })
  async sendMyRecuById(
    @Req() req: AuthenticatedRequest,
    @Param('idRecu') idRecu: string,
    @Res() res: Response,
  ) {
    const data = await this.recusService.sendRecuByIdForClient(
      req.user.sub,
      idRecu,
    );

    return sendResponse(res, HttpStatus.OK, true, data, 'Recu emailed');
  }

  @Get('client/lookup')
  @ApiOperation({ summary: 'Get client by recuId or transactionId' })
  @ApiQuery({ name: 'idRecu', required: false })
  @ApiQuery({ name: 'idTransaction', required: false })
  async getClientByRecuOrTransaction(
    @Query('idRecu') idRecu: string,
    @Query('idTransaction') idTransaction: string,
    @Res() res: Response,
  ) {
    const data = await this.recusService.getClientByRecuOrTransaction({
      idRecu,
      idTransaction,
    });

    return sendResponse(res, HttpStatus.OK, true, data);
  }
}

@ApiTags('Recus')
@ApiBearerAuth()
@Controller('recus/panier')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleUtilisateur.CLIENT)
export class ClientRecusController {
  constructor(private readonly recusService: RecusService) {}

  @Get(':idPanier')
  @ApiOperation({ summary: 'Get current client receipt by panier id' })
  async findMyRecuByPanier(
    @Req() req: AuthenticatedRequest,
    @Param('idPanier') idPanier: string,
    @Res() res: Response,
  ) {
    const data = await this.recusService.findByPanierForClient(
      req.user.sub,
      idPanier,
    );
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post(':idPanier/email')
  @ApiOperation({ summary: 'Send current client receipt to their own email' })
  async sendMyRecuByPanier(
    @Req() req: AuthenticatedRequest,
    @Param('idPanier') idPanier: string,
    @Res() res: Response,
  ) {
    const data = await this.recusService.sendRecuByPanierForClient(
      req.user.sub,
      idPanier,
    );
    return sendResponse(res, HttpStatus.OK, true, data, 'Recu emailed');
  }
}
