import {
  CategorieProduit,
  Emplacement,
  PreferenceAlimentaire,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, Min } from 'class-validator';

export class ListProductsDto {
  @IsOptional()
  @IsEnum(CategorieProduit)
  categorie?: CategorieProduit;

  @IsOptional()
  @IsEnum(Emplacement)
  rayon?: Emplacement;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  instock?: boolean;

  @IsOptional()
  @IsEnum(PreferenceAlimentaire)
  labelAlimentaire?: PreferenceAlimentaire;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minNoteGenerale?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxNoteGenerale?: number;
}
