import { ApiProperty } from '@nestjs/swagger';
import { TypeNotif } from '@prisma/client';

export class NotificationResponseDto {
  @ApiProperty({ example: 'cmnotif123' })
  idNotif!: string;

  @ApiProperty({ example: 'cmclient123' })
  idClient!: string;

  @ApiProperty({ example: 'Bienvenue' })
  titre!: string;

  @ApiProperty({ example: 'Merci d’avoir rejoint 7anouty.' })
  contenu!: string;

  @ApiProperty({ enum: TypeNotif, example: 'RECOMMENDATION' })
  type!: TypeNotif;

  @ApiProperty({ example: '2026-03-26T00:00:00.000Z' })
  dateNotif!: Date;

  @ApiProperty({ example: false })
  estLue!: boolean;

  @ApiProperty({ example: 'cmoffre123', nullable: true })
  idOffre!: string | null;
}
