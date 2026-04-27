import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CategorieProduit } from '@prisma/client';

export class WeightResponseDto {
  @ApiProperty({ example: 'cmweight123' })
  idWeightReading!: string;

  @ApiProperty({ example: 'cmcaddie123' })
  idCaddie!: string;

  @ApiProperty({ example: 1.245 })
  weightKg!: number;

  @ApiProperty({ example: 1245 })
  weightGrams!: number;

  @ApiProperty({ example: true })
  isStable!: boolean;

  @ApiPropertyOptional({ example: 'HX711' })
  source?: string | null;

  @ApiProperty({ example: '2026-04-24T17:30:00.000Z' })
  capturedAt!: Date;
}

export class WeightForProductResponseDto extends WeightResponseDto {
  @ApiProperty({ example: 'cmprod123' })
  idProduit!: string;

  @ApiProperty({ example: 'Pommes Golden' })
  nomProduit!: string;

  @ApiProperty({ enum: CategorieProduit, example: 'FRUITS_LEGUMES' })
  categorie!: CategorieProduit;

  @ApiProperty({ example: 320 })
  prixP!: number;

  @ApiProperty({ example: 398.4 })
  estimatedSubtotal!: number;
}
