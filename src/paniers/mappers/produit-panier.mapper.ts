import { toProductResponse } from '../../products/mappers/products.mapper';
import { ProduitPanierResponseDto } from '../dto/produit-panier-response.dto';

export function toProduitPanierResponse(item: {
  idProduitPanier: string;
  idProduit: string;
  idPanier: string;
  qte: number;
  prixUnitaire: number;
  produit: {
    idProduit: string;
    nomProduit: string;
    barcodeP: string;
    prixP: number;
    imageP: string | null;
    instock: boolean;
    quantite: number;
    poids: number;
    rayon: any;
    categorie: any;
    labelsAlimentaires: any[];
    ingredients: any[];
    vectorEmbeddingsP: number[];
    noteGenerale: number;
  };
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
