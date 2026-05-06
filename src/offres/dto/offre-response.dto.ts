import { ApiProperty } from '@nestjs/swagger';
export class OffreResponseDto {
  @ApiProperty({ example: 'cmoffre123' })
  idOffre!: string;

  @ApiProperty({ example: 'Ramadan' })
  titreOffre!: string;

  @ApiProperty({ example: '2026-04-01T00:00:00.000Z' })
  dateDebut!: Date;

  @ApiProperty({ example: '2026-04-15T00:00:00.000Z' })
  dateFin!: Date;

  @ApiProperty({ example: 10, nullable: true })
  tauxReduction!: number | null;

  @ApiProperty({ example: 450 })
  ancienPrix!: number | null;

  @ApiProperty({ example: 450, nullable: true })
  prixPromo!: number | null;

  @ApiProperty({ example:"" })
  productIds?: string[];

  @ApiProperty({ example: 'https://example.com/image.jpg', nullable: true })
  offreImg!: string | null;
}
