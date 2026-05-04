import { Panier, ProduitPanier, Produit } from '@prisma/client';
import {
  CartStatusResponseDto,
  CartItemDto,
  AllergenAlertDto,
  WeightAlertDto,
} from '../dto/cart-status-response.dto';

type PanierWithItems = Panier & {
  produitPaniers: (ProduitPanier & {
    produit: Produit;
  })[];
};

export function toCartItemDto(
  item: ProduitPanier & { produit: Produit },
): CartItemDto {
  return {
    idProduit: item.idProduit,
    nomProduit: item.produit.nomProduit,
    qte: item.qte,
    prixUnitaire: item.prixUnitaire,
    subtotal: item.qte * item.prixUnitaire,
    imageP: item.produit.imageP,
    poids: item.produit.poids,
  };
}

export function toCartStatusResponse(
  panier: PanierWithItems,
): CartStatusResponseDto {
  const items = panier.produitPaniers.map(toCartItemDto);
  const itemCount = items.reduce((sum, item) => sum + item.qte, 0);
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const expectedWeight = items.reduce(
    (sum, item) => sum + item.qte * item.poids,
    0,
  );

  return {
    idPanier: panier.idPanier,
    items,
    itemCount,
    subtotal,
    discounts: 0,
    total: subtotal,
    expectedWeight,
  };
}

export function toAllergenAlert(
  customerAllergies: string[],
  productIngredients: string[],
): AllergenAlertDto {
  const foundAllergens = customerAllergies.filter((allergen) =>
    productIngredients.some((ingredient) =>
      ingredient.toLowerCase().includes(allergen.toLowerCase()),
    ),
  );

  return {
    hasAllergen: foundAllergens.length > 0,
    allergens: foundAllergens,
    message:
      foundAllergens.length > 0
        ? `ATTENTION: Ce produit contient ${foundAllergens.join(', ').toUpperCase()}`
        : null,
  };
}

export function toWeightAlert(
  expectedWeight: number,
  actualWeight: number,
  tolerance: number = 0.05,
): WeightAlertDto {
  const difference = Math.abs(actualWeight - expectedWeight);
  const maxDifference = expectedWeight * tolerance;

  return {
    expectedWeight,
    actualWeight,
    difference,
    isValid: difference <= maxDifference,
  };
}