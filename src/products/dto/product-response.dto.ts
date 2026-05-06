import { ApiProperty } from '@nestjs/swagger';
import {
  CategorieProduit,
  Composants,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Statut,
} from '@prisma/client';
import { IsEnum } from 'class-validator';

export class ProductResponseDto {
  @ApiProperty({ example: 'cmnxx123...' })
  idProduit!: string;

  @ApiProperty({ example: 'Sardines Fraîches 1kg' })
  nomProduit!: string;

  @ApiProperty({ example: '6130010000103' })
  barcodeP!: string;

  @ApiProperty({ example: 500 })
  prixP!: number;

  @ApiProperty({
    example: 'https://res.cloudinary.com/.../image.png',
    nullable: true,
  })
  imageP!: string | null;

  @ApiProperty({ example: Statut.EN_STOCK })
  @IsEnum(Statut)
  instock!: Statut;

  @ApiProperty({ example: 100 })
  quantite!: number;

  @ApiProperty({ example: 1 })
  poids!: number;

  @ApiProperty({ enum: Emplacement, example: 'C6' })
  rayon!: Emplacement;

  @ApiProperty({ enum: CategorieProduit, example: 'VIANDE' })
  categorie!: CategorieProduit;

  @ApiProperty({ enum: EvenementProduit, example: 'RAMADAN', nullable: true })
  evenement!: EvenementProduit | null;

  @ApiProperty({
    isArray: true,
    enum: PreferenceAlimentaire,
    example: ['SANS_GLUTEN'],
  })
  labelsAlimentaires!: PreferenceAlimentaire[];

  @ApiProperty({ isArray: true, enum: Composants, example: ['EAU'] })
  ingredients!: Composants[];

  @ApiProperty({ isArray: true, example: [0.27, 0.58, 0.49] })
  vectorEmbeddingsP!: number[];

  @ApiProperty({ example: 4.3 })
  noteGenerale!: number;

  @ApiProperty({ example: 'cmmxx123...' })
  idGerant!: string;

  @ApiProperty({ example: 20 })
  proteins!: number;

  @ApiProperty({ example: 15 })
  glucides!: number;

  @ApiProperty({ example: 8 })
  lipides!: number;

  @ApiProperty({ example: 42 })
  nombreAvis!: number;
}
