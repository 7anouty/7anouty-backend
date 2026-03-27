import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRecommandationDto {
  @ApiProperty({ example: 'cmclient123' })
  @IsString()
  idClient!: string;

  @ApiProperty({ example: 0.86 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  scoreAffinite!: number;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateGeneration?: Date;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  estConsulte?: boolean;

  @ApiPropertyOptional({ example: 'Produits conseillés selon vos achats.' })
  @IsOptional()
  @IsString()
  summary?: string;
}
