import { PanierResponseDto } from '../dto/panier-response.dto';

export function toPanierResponse(panier: any): PanierResponseDto {
  return {
    idPanier: panier.idPanier,
    idCaddie: panier.idCaddie,

    poidsTotale: panier.poidsTotale,

    finalPrice: panier.finalPrice ?? panier.poidsTotale,
    discountAppliedPercent: panier.discountAppliedPercent ?? 0,
    pointsUsedForDiscount: panier.pointsUsedForDiscount ?? 0,

    dateCreation: panier.dateCreation,
    isPanier: true,
    status:panier.status
  };
}
