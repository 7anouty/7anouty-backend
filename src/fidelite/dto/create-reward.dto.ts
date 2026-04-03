import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateRewardDto {
  @ApiProperty({ example: 'Bronze 10% de reduction' })
  @IsString()
  titre!: string;

  @ApiPropertyOptional({ example: 'Valable sur le panier total.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 2000 })
  @IsInt()
  @Min(0)
  pointsCost!: number;

  @ApiProperty({ example: 10, description: 'Discount percentage' })
  @IsInt()
  @Min(0)
  discountPercent!: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '2026-04-01' })
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @ApiPropertyOptional({ example: '2026-04-30' })
  @IsOptional()
  @IsDateString()
  validTo?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  expiresInDays?: number;
}
