import { ApiProperty } from '@nestjs/swagger';
import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class ListAchatsResponseDto {
  @ApiProperty({ example: 'cmlist123' })
  idList!: string;

  @ApiProperty({ example: 'cmclient123' })
  idClient!: string;

  @ApiProperty({ 
    example: 'Weekly Groceries',
    description: 'Name of the shopping list'
  })
  nameList!: string;

  @ApiProperty({
    example: '2026-05-18T10:30:00Z',
    description: 'When the list was created'
  })
  createdAt!: Date;

  @ApiProperty({
    example: '2026-05-18T15:45:00Z',
    description: 'When the list was last updated'
  })
  updatedAt!: Date;

  @ApiProperty({ type: [ProductResponseDto] })
  produits!: ProductResponseDto[];
}