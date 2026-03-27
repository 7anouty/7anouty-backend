import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRecommandationDto {
  @ApiPropertyOptional({ example: 0.92 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  scoreAffinite?: number;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateGeneration?: Date;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  estConsulte?: boolean;

  @ApiPropertyOptional({ example: 'Recommandation mise à jour.' })
  @IsOptional()
  @IsString()
  summary?: string;
}
