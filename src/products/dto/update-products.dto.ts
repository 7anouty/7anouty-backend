import {
  CategorieProduit,
  Composants,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Statut,
} from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpdateProductDto {
  @ApiPropertyOptional({ example: 'Sardines Fraîches 1kg' })
  @IsOptional()
  @IsString()
  nomProduit?: string;

  @ApiPropertyOptional({ example: '6130010000103' })
  @IsOptional()
  @IsString()
  barcodeP?: string;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixP?: number;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/.../image.png' })
  @IsOptional()
  @IsString()
  imageP?: string;

  @IsOptional()
  @IsEnum(Statut)
  instock?: Statut;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantite?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  poids?: number;

  @ApiPropertyOptional({ enum: Emplacement, example: 'C6' })
  @IsOptional()
  @IsEnum(Emplacement)
  rayon?: Emplacement;

  @ApiPropertyOptional({ enum: CategorieProduit, example: 'VIANDE' })
  @IsOptional()
  @IsEnum(CategorieProduit)
  categorie?: CategorieProduit;

  @ApiPropertyOptional({ enum: EvenementProduit, example: 'EID_AL_FITR' })
  @IsOptional()
  @IsEnum(EvenementProduit)
  evenement?: EvenementProduit;

  @ApiPropertyOptional({
    isArray: true,
    enum: PreferenceAlimentaire,
    example: ['SANS_GLUTEN'],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @ArrayUnique()
  labelsAlimentaires?: PreferenceAlimentaire[];

  @ApiPropertyOptional({
    isArray: true,
    enum: Composants,
    example: ['EAU'],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(Composants, { each: true })
  @ArrayUnique()
  ingredients?: Composants[];

  @ApiPropertyOptional({
    isArray: true,
    example: [0.27, 0.58, 0.49],
  })
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsNumber({}, { each: true })
  vectorEmbeddingsP?: number[];

  @ApiPropertyOptional({ example: 4.3 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  noteGenerale?: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  proteins?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  glucides?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  lipides?: number;

  @ApiProperty({ example: 42 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  nombreAvis?: number;
}
