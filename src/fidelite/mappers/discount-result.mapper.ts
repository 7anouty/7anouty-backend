import { DiscountResultDto } from "../dto/discount-result.dto";

export function toDiscountResultResponse(data: {
  pointsSpent: number;
  discountPercent: number;
  remainingPoints: number;
}): DiscountResultDto {
  return {
    pointsSpent: data.pointsSpent,
    discountPercent: data.discountPercent,
    remainingPoints: data.remainingPoints,
  };
}