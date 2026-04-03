import { RewardResponseDto } from '../dto/reward-response.dto';

export function toRewardResponse(r: {
  idReward: string;
  titre: string;
  description: string | null;
  pointsCost: number;
  discountPercent: number;
  isActive: boolean;
  validFrom: Date | null;
  validTo: Date | null;
  expiresInDays: number | null;
}): RewardResponseDto {
  return {
    idReward: r.idReward,
    titre: r.titre,
    description: r.description,
    pointsCost: r.pointsCost,
    discountPercent: r.discountPercent,
    isActive: r.isActive,
    validFrom: r.validFrom,
    validTo: r.validTo,
    expiresInDays: r.expiresInDays,
  };
}
