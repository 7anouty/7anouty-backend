import { ApiProperty } from '@nestjs/swagger';
import { TypeOffre } from '@prisma/client';

export class OffreResponseDto {
  @ApiProperty({ example: 'cmoffre123' })
  idOffre!: string;

  @ApiProperty({ example: '2026-04-01T00:00:00.000Z' })
  dateDebut!: Date;

  @ApiProperty({ example: '2026-04-15T00:00:00.000Z' })
  dateFin!: Date;

  @ApiProperty({ example: 10, nullable: true })
  tauxReduction!: number | null;

  @ApiProperty({ example: 450, nullable: true })
  prixPromo!: number | null;

  @ApiProperty({ enum: TypeOffre, example: 'PROMOTION' })
  typeOffre!: TypeOffre;
}
