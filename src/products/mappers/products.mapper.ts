import {
  CategorieProduit,
  Composants,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
} from '@prisma/client';
import { ProductResponseDto } from '../dto/product-response.dto';

export function toProductResponse(p: {
  idProduit: string;
  nomProduit: string;
  barcodeP: string;
  prixP: number;
  imageP: string | null;
  instock: boolean;
  quantite: number;
  poids: number;
  rayon: Emplacement;
  categorie: CategorieProduit;
  evenement: EvenementProduit | null;
  labelsAlimentaires: PreferenceAlimentaire[];
  ingredients: Composants[];
  vectorEmbeddingsP: number[];
  noteGenerale: number;
}): ProductResponseDto {
  return {
    idProduit: p.idProduit,
    nomProduit: p.nomProduit,
    barcodeP: p.barcodeP,
    prixP: p.prixP,
    imageP: p.imageP,
    instock: p.instock,
    quantite: p.quantite,
    poids: p.poids,
    rayon: p.rayon,
    categorie: p.categorie,
    evenement: p.evenement,
    labelsAlimentaires: p.labelsAlimentaires,
    ingredients: p.ingredients,
    vectorEmbeddingsP: p.vectorEmbeddingsP,
    noteGenerale: p.noteGenerale,
  };
}
