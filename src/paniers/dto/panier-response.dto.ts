export class PanierResponseDto {
  idPanier!: string;
  idCaddie?: string | null;
  poidsTotale!: number;
  finalPrice!: number;
  discountAppliedPercent!: number;
  pointsUsedForDiscount!: number;
  dateCreation!: Date;
  isPanier!: boolean;
  status!:"ACTIVE" | "CHECKED_OUT" | "ABANDONED";
}
