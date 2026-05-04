import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, Min, Max, IsOptional, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export enum DetectionMethod {
  CAMERA = 'CAMERA',
  BARCODE = 'BARCODE',
}

export class AddProductCvDto {
  @ApiProperty({ example: 'cmprod12345', description: 'Product ID detected by CV' })
  @IsString()
  idProduit!: string;

  @ApiProperty({ example: 'cmpan123', description: 'Panier ID' })
  @IsString()
  idPanier!: string;

  @ApiProperty({ example: 1, description: 'Quantity to add' })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  qte!: number;

  @ApiProperty({ example: 0.92, description: 'CV detection confidence (0-1)' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;

  @ApiProperty({ enum: DetectionMethod, example: 'CAMERA' })
  @IsEnum(DetectionMethod)
  detectionMethod!: DetectionMethod;

  @ApiPropertyOptional({ example: 1250.5, description: 'Current cart weight in grams' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  currentWeight?: number;
}