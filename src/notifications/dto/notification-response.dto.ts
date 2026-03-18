import { TypeNotif } from '@prisma/client';

export class NotificationResponseDto {
  idNotif!: string;
  idClient!: string;
  titre!: string;
  contenu!: string;
  type!: TypeNotif;
  dateNotif!: Date;
  estLue!: boolean;
  idOffre!: string | null;
}
