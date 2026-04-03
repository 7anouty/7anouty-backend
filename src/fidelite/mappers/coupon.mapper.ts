import { CouponStatus } from '@prisma/client';
import { CouponResponseDto } from '../dto/coupon-response.dto';
import { toRewardResponse } from './reward.mapper';

export function toCouponResponse(c: {
  idCoupon: string;
  code: string;
  status: CouponStatus;
  issuedAt: Date;
  expiresAt: Date | null;
  usedAt: Date | null;
  reward: {
    idReward: string;
    titre: string;
    description: string | null;
    pointsCost: number;
    discountPercent: number;
    isActive: boolean;
    validFrom: Date | null;
    validTo: Date | null;
    expiresInDays: number | null;
  };
}): CouponResponseDto {
  return {
    idCoupon: c.idCoupon,
    code: c.code,
    status: c.status,
    issuedAt: c.issuedAt,
    expiresAt: c.expiresAt,
    usedAt: c.usedAt,
    reward: toRewardResponse(c.reward),
  };
}
