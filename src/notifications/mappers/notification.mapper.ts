import { Prisma, TypeNotif } from '@prisma/client';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { UpdateNotificationDto } from '../dto/update-notification.dto';
import { NotificationResponseDto } from '../dto/notification-response.dto';

export function toNotificationResponse(
  n: {
    idNotif: string;
    idClient: string;
    titre: string;
    contenu: string;
    type: TypeNotif;
    dateNotif: Date;
    estLue: boolean;
  },
  idOffre?: string | null,
): NotificationResponseDto {
  return {
    idNotif: n.idNotif,
    idClient: n.idClient,
    titre: n.titre,
    contenu: n.contenu,
    type: n.type,
    dateNotif: n.dateNotif,
    estLue: n.estLue,
    idOffre: idOffre ?? null,
  };
}

export function toCreateNotificationData(
  dto: CreateNotificationDto,
  dateNotif: Date,
): Prisma.NotificationCreateInput {
  return {
    client: { connect: { idClient: dto.idClient } },
    titre: dto.titre,
    contenu: dto.contenu,
    type: dto.type,
    dateNotif,
    estLue: dto.estLue ?? false,
  };
}


export function toUpdateNotificationData(
  dto: UpdateNotificationDto,
  dateNotif?: Date,
): Prisma.NotificationUpdateInput {
  return {
    titre: dto.titre,
    contenu: dto.contenu,
    type: dto.type,
    dateNotif: dateNotif ?? undefined,
    estLue: dto.estLue,
  };
}
