import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class CvResultDto {
  @ApiProperty()
  @IsString()
  idPanier!: string;

  @ApiProperty()
  @IsString()
  productId!: string;

  
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;
}