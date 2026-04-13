export class OrderResponseDto {
  idOrder!: string;
  idClient!: string;
  idPanier!: string;
  montant!: number;
  statut!: string;
  chargilyCheckoutId?: string | null;
  chargilyCheckoutUrl?: string | null;
  chargilyPaymentId?: string | null;
  paidAt?: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
}