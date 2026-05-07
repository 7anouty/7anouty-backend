import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  Min,
  Max,
  IsString,
  IsArray,
} from 'class-validator';

export class CreateOffreDto {
  @ApiProperty({
    example: ['Promo Ramadan'],
    description: 'Titre d offre',
  })
  @IsString()
  titreOffre!: string;

  @ApiProperty({ example: '2026-04-01' })
  @IsDateString()
  dateDebut!: string;

  @ApiProperty({ example: '2026-04-15' })
  @IsDateString()
  dateFin!: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  tauxReduction?: number;

  @ApiPropertyOptional({ example: 450 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  ancienPrix?: number;

  @ApiPropertyOptional({ example: 450 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixPromo?: number;

  @ApiPropertyOptional({
    type: [String],
    example: ['cmprod123', 'cmprod456'],
  })
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return value.split(',').map((v) => v.trim());
    return [];
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  productIds?: string[];
}
