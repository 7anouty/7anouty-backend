import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsNumber, Min } from 'class-validator';

export class CreatePanierDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  poidsTotale?: number;

  @IsOptional()
  @IsString()
  idCaddie?: string;
}
