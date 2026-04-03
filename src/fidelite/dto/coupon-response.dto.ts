import { ApiProperty } from '@nestjs/swagger';
import { CouponStatus } from '@prisma/client';
import { RewardResponseDto } from './reward-response.dto';

export class CouponResponseDto {
  @ApiProperty({ example: 'cmcoupon123' })
  idCoupon!: string;

  @ApiProperty({ example: 'PJAI-FZ74-6S7K' })
  code!: string;

  @ApiProperty({ enum: CouponStatus, example: 'ACTIVE' })
  status!: CouponStatus;

  @ApiProperty({ example: '2026-04-03T12:00:00.000Z' })
  issuedAt!: Date;

  @ApiProperty({ example: '2026-05-03T12:00:00.000Z', nullable: true })
  expiresAt!: Date | null;

  @ApiProperty({ example: null, nullable: true })
  usedAt!: Date | null;

  @ApiProperty()
  reward!: RewardResponseDto;
}
