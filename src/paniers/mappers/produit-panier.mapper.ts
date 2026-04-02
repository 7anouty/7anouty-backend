import { Produit } from '@prisma/client';
import { toProductResponse } from '../../products/mappers/products.mapper';
import { ProduitPanierResponseDto } from '../dto/produit-panier-response.dto';

export function toProduitPanierResponse(item: {
  idProduitPanier: string;
  idProduit: string;
  idPanier: string;
  qte: number;
  prixUnitaire: number;
  produit: Produit;
}): ProduitPanierResponseDto {
  return {
    idProduitPanier: item.idProduitPanier,
    idProduit: item.idProduit,
    idPanier: item.idPanier,
    qte: item.qte,
    prixUnitaire: item.prixUnitaire,
    produit: toProductResponse(item.produit),
  };
}
