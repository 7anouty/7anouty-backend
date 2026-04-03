import { ApiProperty } from '@nestjs/swagger';

export class RewardResponseDto {
  @ApiProperty({ example: 'cmreward123' })
  idReward!: string;

  @ApiProperty({ example: 'Bronze 10% de reduction' })
  titre!: string;

  @ApiProperty({ example: 'Valable sur le panier total.', nullable: true })
  description!: string | null;

  @ApiProperty({ example: 2000 })
  pointsCost!: number;

  @ApiProperty({ example: 10 })
  discountPercent!: number;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: '2026-04-01', nullable: true })
  validFrom!: Date | null;

  @ApiProperty({ example: '2026-04-30', nullable: true })
  validTo!: Date | null;

  @ApiProperty({ example: 30, nullable: true })
  expiresInDays!: number | null;

  // for client view
  @ApiProperty({ example: true, required: false })
  canRedeem?: boolean;
}
