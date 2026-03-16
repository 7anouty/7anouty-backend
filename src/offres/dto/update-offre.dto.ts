import { TypeOffre } from '@prisma/client';
import { IsDateString, IsEnum, IsNumber, IsOptional, Min, Max } from 'class-validator';

export class UpdateOffreDto {
  @IsOptional()
  @IsDateString()
  dateDebut?: string;

  @IsOptional()
  @IsDateString()
  dateFin?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  tauxReduction?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  prixPromo?: number;

  @IsOptional()
  @IsEnum(TypeOffre)
  typeOffre?: TypeOffre;
}
