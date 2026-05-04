import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ReportCvErrorDto {
  @ApiProperty({ example: 'cmprod12345', description: 'Product ID that CV detected (wrong)' })
  @IsString()
  detectedProductId!: string;

  @ApiProperty({ example: '3033710099999', description: 'Actual barcode scanned by user' })
  @IsString()
  actualBarcode!: string;

  @ApiPropertyOptional({ example: 'cmprod67890', description: 'Actual product ID' })
  @IsOptional()
  @IsString()
  actualProductId?: string;

  @ApiProperty({ example: 'cmpan123', description: 'Panier ID' })
  @IsString()
  idPanier!: string;

  @ApiProperty({ example: 0.92, description: 'CV confidence when it made the mistake' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;

  @ApiPropertyOptional({ example: '2026-05-02T10:30:00Z' })
  @IsOptional()
  @IsString()
  timestamp?: string;
}