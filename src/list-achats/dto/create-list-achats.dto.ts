import { IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateListAchatsDto {
    @ApiPropertyOptional({
    example: 'Weekly Groceries',
    description: 'Name of the shopping list',
    maxLength: 100,
    minLength: 1,
  })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'List name must be at least 1 character long' })
  @MaxLength(100, { message: 'List name must not exceed 100 characters' })
  nameList?: string;


  @ApiPropertyOptional({
    example: ['cmprod123', 'cmprod456'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  productIds?: string[];
}
