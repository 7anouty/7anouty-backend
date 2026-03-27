import { ApiProperty } from '@nestjs/swagger';
import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class ListAchatsResponseDto {
  @ApiProperty({ example: 'cmlist123' })
  idList!: string;

  @ApiProperty({ example: 'cmclient123' })
  idClient!: string;

  @ApiProperty({ type: [ProductResponseDto] })
  produits!: ProductResponseDto[];
}
