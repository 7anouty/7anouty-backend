import {
  CategorieProduit,
  Composants,
  Emplacement,
  PreferenceAlimentaire,
  EvenementProduit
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

const parseJsonArray = (value: unknown): unknown => {
  if (value === undefined || value === null || value === '') return undefined;
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return JSON.parse(value);
  return value;
};

export class CreateProductDto {
  @ApiProperty({ example: 'cmmxx123abc' })
  @IsString()
  idGerant!: string;

  @ApiProperty({ example: 'Sardines Fraîches 1kg' })
  @IsString()
  nomProduit!: string;

  @ApiProperty({ example: '6130010000103' })
  @IsString()
  barcodeP!: string;

  @ApiProperty({ example: 500 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixP!: number;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/.../image.png' })
  @IsOptional()
  @IsString()
  imageP?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    return value === true || value === 'true' || value === 1 || value === '1';
  })
  @IsBoolean()
  instock?: boolean = true;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantite?: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  poids!: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  proteins?: number = 0;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  glucides?: number = 0;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  lipides?: number = 0;

  @ApiProperty({ enum: Emplacement, example: 'C6' })
  @IsEnum(Emplacement)
  rayon!: Emplacement;

  @ApiProperty({ enum: CategorieProduit, example: 'VIANDE' })
  @IsEnum(CategorieProduit)
  categorie!: CategorieProduit;

  @ApiPropertyOptional({ enum: EvenementProduit, example: 'RAMADAN' })
  @IsOptional()
  @IsEnum(EvenementProduit)
  evenement?: EvenementProduit;

  @ApiPropertyOptional({
    isArray: true,
    enum: PreferenceAlimentaire,
    example: ['SANS_GLUTEN'],
  })
  @IsOptional()
  @Transform(({ value }) => parseJsonArray(value))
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
  @Transform(({ value }) => parseJsonArray(value))
  @IsArray()
  @IsEnum(Composants, { each: true })
  @ArrayUnique()
  ingredients?: Composants[];

  @ApiPropertyOptional({
    isArray: true,
    example: [0.27, 0.58, 0.49],
  })
  @IsOptional()
  @Transform(({ value }) => parseJsonArray(value))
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
}