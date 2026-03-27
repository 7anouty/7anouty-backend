import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RecommandationProductsDto {
  @ApiProperty({
    example: ['cmprod123', 'cmprod456'],
    description: 'IDs des produits à lier',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];
}
