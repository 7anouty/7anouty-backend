import { LoyaltySummaryDto } from '../dto/loyalty-summary.dto';

export function toLoyaltySummaryResponse(data: {
  totalPoints: number;
  currentDiscount: number;
  nextTierPoints: number | null;
  pointsNeeded: number | null;
  discountTiers: Array<{ points: number; discount: number }>;
}): LoyaltySummaryDto {
  return {
    totalPoints: data.totalPoints,
    currentDiscount: data.currentDiscount,
    nextTierPoints: data.nextTierPoints,
    pointsNeeded: data.pointsNeeded,
    discountTiers: data.discountTiers,
  };
}