import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

const EVENTS = ['normal', 'vendredi', 'ramadan', 'aid'] as const;
const SEASONS = ['winter', 'summer', 'spring', 'fall'] as const;

function csvToArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

export class RecommendationQueryDto {
  @ApiPropertyOptional({
    example: 'cmprod100,cmprod200',
    description: 'CSV list of basket product IDs.',
  })
  @Transform(({ value }) => csvToArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  basket_ids?: string[];

  @ApiPropertyOptional({ example: 'ramadan', enum: EVENTS })
  @ValidateIf((_, value) => value !== undefined && value !== null && value !== '')
  @IsString()
  @IsIn(EVENTS)
  @IsOptional()
  active_event?: string;

  @ApiPropertyOptional({ example: 'summer', enum: SEASONS })
  @ValidateIf((_, value) => value !== undefined && value !== null && value !== '')
  @IsString()
  @IsIn(SEASONS)
  @IsOptional()
  active_season?: string;

  @ApiPropertyOptional({
    example: 'gluten,lactose',
    description:
      'Optional CSV list. If omitted, service should fetch allergies from profile when available.',
  })
  @Transform(({ value }) => csvToArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  client_allergies?: string[];

  @ApiPropertyOptional({
    example: 'cmprod010,cmprod011',
    description:
      'Optional CSV list. If omitted, service should fetch recent purchases from orders when available.',
  })
  @Transform(({ value }) => csvToArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  recent_purchase_ids?: string[];

  @ApiPropertyOptional({ example: 7, default: 7 })
  @Type(() => Number)
  @Min(1)
  @IsOptional()
  k?: number;
}
