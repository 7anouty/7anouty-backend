import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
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

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findAll(@Query() query: ListNotificationsDto, @Res() res: Response) {
    const data = await this.notificationsService.findAll(query);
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
}
