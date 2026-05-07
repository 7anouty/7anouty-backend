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
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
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
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @SkipThrottle()
  @Get()
  @ApiOperation({ summary: 'List notifications (GERANT or admin usage)' })
  @ApiQuery({ name: 'idClient', required: false, example: 'cmclient123' })
  @ApiQuery({ name: 'estLue', required: false, example: false })
  @ApiQuery({ name: 'type', required: false, example: 'RECOMMENDATION' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          items: [
            {
              idNotif: 'cmnotif123',
              idClient: 'cmclient123',
              titre: 'Bienvenue',
              contenu: 'Merci d’avoir rejoint 7anouty.',
              type: 'RECOMMENDATION',
              dateNotif: '2026-03-26T00:00:00.000Z',
              estLue: false,
              idOffre: 'cmoffre123',
            },
          ],
          pagination: {
            page: 1,
            limit: 10,
            total: 1,
            totalPages: 1,
          },
        },
      },
    },
  })
  async findAll(@Query() query: ListNotificationsDto, @Res() res: Response) {
    const data = await this.notificationsService.findAll(query);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get('me')
  @ApiOperation({ summary: 'Get current client notifications' })
  async myNotifications(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const data = await this.notificationsService.findMine(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get(':id')
  @ApiOperation({ summary: 'Get notification by id' })
  async findOne(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.findOne(id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Create notification (GERANT)' })
  @ApiBody({ type: CreateNotificationDto })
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

  @SkipThrottle()
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Update notification (GERANT)' })
  @ApiBody({ type: UpdateNotificationDto })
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

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Delete notification (GERANT)' })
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

  @SkipThrottle()
  @Get(':id/offre')
  @ApiOperation({ summary: 'Get linked offer id for notification' })
  async getOffre(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.getOffreLink(id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @Post(':id/offre')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Link offer to notification (GERANT)' })
  @ApiBody({ type: NotificationOffreDto })
  async linkOffre(
    @Param('id') id: string,
    @Body() dto: NotificationOffreDto,
    @Res() res: Response,
  ) {
    const data = await this.notificationsService.linkOffre(id, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Offre linked');
  }

  @SkipThrottle()
  @Delete(':id/offre')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Unlink offer from notification (GERANT)' })
  async unlinkOffre(@Param('id') id: string, @Res() res: Response) {
    const data = await this.notificationsService.unlinkOffre(id);
    return sendResponse(res, StatusCodes.OK, true, data, 'Offre unlinked');
  }
}
