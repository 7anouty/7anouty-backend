import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const EVENTS = ['normal', 'vendredi', 'ramadan', 'aid'] as const;
const SEASONS = ['winter', 'summer', 'spring', 'fall'] as const;

function toStringArray(value: unknown): string[] {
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

function normalizeIngredient(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

export class RecommendationTriggerDto {
  @ApiProperty({
    example: 'cmclient123',
    description:
      'Client ID. In production, prefer extracting this from token/session and ignore client_id from body.',
  })
  @IsString()
  client_id!: string;

  @ApiPropertyOptional({
    example: ['cmprod100', 'cmprod200'],
    type: [String],
  })
  @Transform(({ value }) => toStringArray(value))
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
    example: ['gluten', 'lactose'],
    type: [String],
  })
  @Transform(({ value }) => toStringArray(value).map(normalizeIngredient))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  client_allergies?: string[];

  @ApiPropertyOptional({
    example: ['cmprod010', 'cmprod011'],
    type: [String],
    description: 'Products bought by the client in the last 7 days.',
  })
  @Transform(({ value }) => toStringArray(value))
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  recent_purchase_ids?: string[];

  @ApiPropertyOptional({ example: 7, default: 7 })
  @Type(() => Number)
  @IsOptional()
  k?: number;
}
