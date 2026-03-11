import {
  CategorieProduit,
  Composants,
  Emplacement,
  PreferenceAlimentaire,
} from '@prisma/client';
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
  @IsString()
  nomProduit!: string;

  @IsString()
  barcodeP!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixP!: number;

  @IsOptional()
  @IsString()
  imageP?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    return value === true || value === 'true' || value === 1 || value === '1';
  })
  @IsBoolean()
  instock?: boolean = true;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantite?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  poids!: number;

  @IsEnum(Emplacement)
  rayon!: Emplacement;

  @IsEnum(CategorieProduit)
  categorie!: CategorieProduit;

  @IsOptional()
  @Transform(({ value }) => parseJsonArray(value))
  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @ArrayUnique()
  labelsAlimentaires?: PreferenceAlimentaire[];

  @IsOptional()
  @Transform(({ value }) => parseJsonArray(value))
  @IsArray()
  @IsEnum(Composants, { each: true })
  @ArrayUnique()
  ingredients?: Composants[];

  @IsOptional()
  @Transform(({ value }) => parseJsonArray(value))
  @IsArray()
  @Type(() => Number)
  @IsNumber({}, { each: true })
  vectorEmbeddingsP?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  noteGenerale?: number;
}
