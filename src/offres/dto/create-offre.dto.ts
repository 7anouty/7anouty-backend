import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  Min,
  Max,
  IsString,
} from 'class-validator';

export class CreateOffreDto {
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

  @ApiPropertyOptional({ example: 'https://example.com/image.jpg' })
  @IsOptional()
  @IsString()
  offreImg?: string;
}
