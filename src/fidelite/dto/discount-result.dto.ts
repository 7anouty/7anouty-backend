import { ApiProperty } from '@nestjs/swagger';

export class DiscountResultDto {
  @ApiProperty({ example: 10000, description: 'Points that were spent' })
  pointsSpent!: number;

  @ApiProperty({ example: 5, description: 'Discount percentage applied' })
  discountPercent!: number;

  @ApiProperty({ example: 0, description: 'Remaining points after deduction' })
  remainingPoints!: number;
}