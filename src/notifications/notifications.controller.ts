import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleUtilisateur } from '@prisma/client';
import { sendResponse } from '../utils/response';
import { ListNotificationsDto } from './dto/list-notification.dto';
import { NotificationOffreDto } from './dto/notification-offre.dto';
import type { AuthenticatedRequest } from '../types/authReq.type';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findAll(@Query() query: ListNotificationsDto, @Res() res: Response) {
    const data = await this.notificationsService.findAll(query);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Get('me')
  async myNotifications(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const data = await this.notificationsService.findMine(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.findOne(id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async create(@Body() dto: CreateNotificationDto, @Res() res: Response) {
    const data = await this.notificationsService.create(dto);
    return sendResponse(
      res,
      StatusCodes.CREATED,
      true,
      data,
      'Notification created',
    );
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateNotificationDto,
    @Res() res: Response,
  ) {
    const data = await this.notificationsService.update(id, dto);
    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Notification updated',
    );
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async remove(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.remove(id);
    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Notification deleted',
    );
  }

  @Get(':id/offre')
  async getOffre(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.getOffreLink(id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post(':id/offre')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async linkOffre(
    @Param('id') id: string,
    @Body() dto: NotificationOffreDto,
    @Res() res: Response,
  ) {
    const data = await this.notificationsService.linkOffre(id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Offre linked');
  }

  @Delete(':id/offre')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async unlinkOffre(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.unlinkOffre(id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Offre unlinked');
  }
}
