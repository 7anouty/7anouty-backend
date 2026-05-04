export class CartItemDto {
  idProduit!: string;
  nomProduit!: string;
  qte!: number;
  prixUnitaire!: number;
  subtotal!: number;
  imageP?: string | null;
  poids!: number;
}

export class AllergenAlertDto {
  hasAllergen!: boolean;
  allergens!: string[];
  message?: string | null;
}

export class WeightAlertDto {
  expectedWeight!: number;
  actualWeight!: number;
  difference!: number;
  isValid!: boolean;
}

export class CartStatusResponseDto {
  idPanier!: string;
  items!: CartItemDto[];
  itemCount!: number;
  subtotal!: number;
  discounts!: number;
  total!: number;
  expectedWeight!: number;
}