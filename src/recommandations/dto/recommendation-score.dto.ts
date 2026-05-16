import { ApiProperty } from '@nestjs/swagger';

export class RecommendationScoreDto {
  @ApiProperty({ example: 'cmprod123' })
  productId!: string;

  @ApiProperty({ example: 0.873421 })
  score!: number;
}
