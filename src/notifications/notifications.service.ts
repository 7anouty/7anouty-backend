import { Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '../prisma.client';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import {
  toCreateNotificationData,
  toNotificationResponse,
  toUpdateNotificationData,
} from './mappers/notification.mapper';
import { ListNotificationsDto } from './dto/list-notification.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class NotificationsService {
  private readonly prisma = prisma;

  async create(dto: CreateNotificationDto) {
    const client = await this.prisma.client.findUnique({
      where: { idClient: dto.idClient },
    });
    if (!client) throw new NotFoundException('Client not found');

    const idOffre = dto.idOffre?.trim();
    if (idOffre) {
      const offre = await this.prisma.offre.findUnique({
        where: { idOffre: idOffre },
      });
      if (!offre) throw new NotFoundException('Offre not found');
    }

    const dateNotif = dto.dateNotif ? new Date(dto.dateNotif) : new Date();

    const notification = await this.prisma.notification.create({
      data: toCreateNotificationData(dto, dateNotif),
    });

    if (idOffre) {
      await this.prisma.notificationOffre.create({
        data: { idNotif: notification.idNotif, idOffre },
      });
    }

    return toNotificationResponse(notification, idOffre ?? null);
  }

  async findAll(filters: ListNotificationsDto) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 10;

    const where: Prisma.NotificationWhereInput = {
      ...(filters.idClient ? { idClient: filters.idClient } : {}),
      ...(filters.estLue !== undefined ? { estLue: filters.estLue } : {}),
      ...(filters.type ? { type: filters.type } : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        orderBy: { dateNotif: 'desc' },
        include: { notificationOffres: true },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const data = rows.map((n) =>
      toNotificationResponse(n, n.notificationOffres[0]?.idOffre ?? null),
    );

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(idNotif: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { idNotif },
      include: { notificationOffres: true },
    });
    if (!notification) throw new NotFoundException('Notification not found');

    return toNotificationResponse(
      notification,
      notification.notificationOffres[0]?.idOffre ?? null,
    );
  }

  async update(idNotif: string, dto: UpdateNotificationDto) {
    const existing = await this.prisma.notification.findUnique({
      where: { idNotif },
      include: { notificationOffres: true },
    });
    if (!existing) throw new NotFoundException('Notification not found');

    const dateNotif = dto.dateNotif ? new Date(dto.dateNotif) : undefined;

    const updated = await this.prisma.notification.update({
      where: { idNotif },
      data: toUpdateNotificationData(dto, dateNotif),
    });

    if (dto.idOffre !== undefined) {
      const idOffre = dto.idOffre?.trim();

      if (!idOffre) {
        await this.prisma.notificationOffre.deleteMany({ where: { idNotif } });
      } else {
        const offre = await this.prisma.offre.findUnique({
          where: { idOffre },
        });
        if (!offre) throw new NotFoundException('Offre not found');

        await this.prisma.notificationOffre.upsert({
          where: { idNotif },
          update: { idOffre },
          create: { idNotif, idOffre },
        });
      }
    }

    const link = await this.prisma.notificationOffre.findUnique({
      where: { idNotif },
    });

    return toNotificationResponse(updated, link?.idOffre ?? null);
  }

  async remove(idNotif: string) {
    const existing = await this.prisma.notification.findUnique({
      where: { idNotif },
    });
    if (!existing) throw new NotFoundException('Notification not found');

    const deleted = await this.prisma.notification.delete({
      where: { idNotif },
    });

    return toNotificationResponse(deleted, null);
  }
}
