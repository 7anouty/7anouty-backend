import { ApiProperty } from '@nestjs/swagger';
import { MethodeDePaiement } from '@prisma/client';

export class RecuResponseDto {
  @ApiProperty({ example: 'cmrecu123' })
  idRecu!: string;

  @ApiProperty({ example: 'REC-20260326-0001' })
  numRecu!: string;

  @ApiProperty({ example: 'TX-20260326-0001' })
  idTransaction!: string;

  @ApiProperty({ example: '2026-03-26T00:00:00.000Z' })
  dateR!: Date;

  @ApiProperty({ example: '2026-03-26T12:30:00.000Z' })
  heureR!: Date;

  @ApiProperty({ enum: MethodeDePaiement, example: 'CARTE_DE_CREDIT' })
  methodeDePaiement!: MethodeDePaiement;

  @ApiProperty({ example: 1250 })
  prix_total!: number;
}
