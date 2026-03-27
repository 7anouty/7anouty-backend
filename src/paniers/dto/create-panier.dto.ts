import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsNumber, Min } from 'class-validator';

export class CreatePanierDto {
  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  poidsTotale?: number;

  @ApiPropertyOptional({ example: 'cmcaddie123' })
  @IsOptional()
  @IsString()
  idCaddie?: string;
}
