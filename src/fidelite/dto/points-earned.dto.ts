import { ApiProperty } from '@nestjs/swagger';

export class PointsEarnedDto {
  @ApiProperty({ example: 1900, description: 'Points earned from this transaction' })
  earned!: number;
}