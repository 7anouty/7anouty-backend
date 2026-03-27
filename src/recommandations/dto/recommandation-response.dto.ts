import { ApiProperty } from '@nestjs/swagger';
import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class RecommandationResponseDto {
  @ApiProperty({ example: 'cmrec123' })
  idRec!: string;

  @ApiProperty({ example: 'cmclient123' })
  idClient!: string;

  @ApiProperty({ example: 0.86 })
  scoreAffinite!: number;

  @ApiProperty({ example: '2026-03-26T00:00:00.000Z' })
  dateGeneration!: Date;

  @ApiProperty({ example: false })
  estConsulte!: boolean;

  @ApiProperty({ example: 'Produits conseillés selon vos achats.' })
  summary!: string | null;

  @ApiProperty({ type: [ProductResponseDto] })
  produits!: ProductResponseDto[];
}
