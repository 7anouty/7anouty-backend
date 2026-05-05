import {
  CategorieProduit,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Statut,
} from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, Min } from 'class-validator';

export class ListProductsDto {
  @ApiPropertyOptional({ enum: CategorieProduit, example: 'VIANDE' })
  @IsOptional()
  @IsEnum(CategorieProduit)
  categorie?: CategorieProduit;

  @ApiPropertyOptional({ enum: EvenementProduit, example: 'RAMADAN' })
  @IsOptional()
  @IsEnum(EvenementProduit)
  evenement?: EvenementProduit;

  @ApiPropertyOptional({ enum: Emplacement, example: 'C6' })
  @IsOptional()
  @IsEnum(Emplacement)
  rayon?: Emplacement;

  @ApiPropertyOptional({ enum: Statut, example: Statut.EN_STOCK })
  @IsOptional()
  @IsEnum(Statut)
  instock?: Statut;

  @ApiPropertyOptional({ enum: PreferenceAlimentaire, example: 'SANS_GLUTEN' })
  @IsOptional()
  @IsEnum(PreferenceAlimentaire)
  labelAlimentaire?: PreferenceAlimentaire;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minNoteGenerale?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxNoteGenerale?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minProteins?: number;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxProteins?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minGlucides?: number;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxGlucides?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minLipides?: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxLipides?: number;
}
