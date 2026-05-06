import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @IsNumber()
  @Min(0)
  @Max(100)
  tauxReduction?: number;

  @ApiPropertyOptional({ example: 450 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  ancienPrix?: number;

  @ApiPropertyOptional({ example: 450 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  prixPromo?: number;

  @ApiPropertyOptional({
    example: ['prod_1', 'prod_2'],
    description: 'List of product IDs linked to this offer',
  })
  @IsArray()
  @IsString({ each: true })
  produits!: string[];

  @ApiPropertyOptional({ example: 'https://example.com/image.jpg' })
  @IsOptional()
  @IsString()
  offreImg?: string;
}
