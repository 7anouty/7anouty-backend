import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class RecordWeightDto {
  @ApiProperty({ example: 'cmcaddie123' })
  @IsString()
  idCaddie!: string;

  @ApiProperty({
    example: 1.245,
    description: 'Measured weight value from the sensor',
  })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  weight!: number;

  @ApiPropertyOptional({
    example: 'kg',
    enum: ['kg', 'g'],
    description: 'Unit sent by the sensor. Backend normalizes to kg.',
  })
  @IsOptional()
  @IsIn(['kg', 'g'])
  unit?: 'kg' | 'g';

  @ApiPropertyOptional({
    example: 1.247,
    description: 'Optional raw reading before normalization/filtering',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  rawWeight?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isStable?: boolean;

  @ApiPropertyOptional({ example: 'HX711' })
  @IsOptional()
  @IsString()
  source?: string;
}
