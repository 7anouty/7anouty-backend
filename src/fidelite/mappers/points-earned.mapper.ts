import { PointsEarnedDto } from "../dto/points-earned.dto";

export function toPointsEarnedResponse(earned: number): PointsEarnedDto {
  return {
    earned,
  };
}