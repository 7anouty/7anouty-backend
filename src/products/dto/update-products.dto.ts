import {
  CategorieProduit,
  Composants,
  Emplacement,
  PreferenceAlimentaire,
} from '@prisma/client';
import { Type } from 'class-transformer';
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
  @IsOptional()
  @IsString()
  nomProduit?: string;

  @IsOptional()
  @IsString()
  barcodeP?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixP?: number;

  @IsOptional()
  @IsString()
  imageP?: string;

  @IsOptional()
  @IsBoolean()
  instock?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantite?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  poids?: number;

  @IsOptional()
  @IsEnum(Emplacement)
  rayon?: Emplacement;

  @IsOptional()
  @IsEnum(CategorieProduit)
  categorie?: CategorieProduit;

  @IsOptional()
  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @ArrayUnique()
  labelsAlimentaires?: PreferenceAlimentaire[];

  @IsOptional()
  @IsArray()
  @IsEnum(Composants, { each: true })
  @ArrayUnique()
  ingredients?: Composants[];

  @IsOptional()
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
