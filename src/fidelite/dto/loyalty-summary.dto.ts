import { ApiProperty } from '@nestjs/swagger';

export class LoyaltySummaryDto {
  @ApiProperty({ example: 10000 })
  totalPoints!: number;

  @ApiProperty({ example: 5, description: 'Current discount percentage available' })
  currentDiscount!: number;

  @ApiProperty({ example: 20000, nullable: true })
  nextTierPoints!: number | null;

  @ApiProperty({ example: 10000, nullable: true })
  pointsNeeded!: number | null;

  @ApiProperty({
    example: [
      { points: 10000, discount: 5 },
      { points: 20000, discount: 10 },
      { points: 30000, discount: 15 },
      { points: 40000, discount: 20 },
      { points: 50000, discount: 25 },
      { points: 60000, discount: 30 },
    ],
  })
  discountTiers!: Array<{ points: number; discount: number }>;
}