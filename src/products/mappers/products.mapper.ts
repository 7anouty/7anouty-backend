import {
  CategorieProduit,
  Composants,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Statut,
} from '@prisma/client';
import { ProductResponseDto } from '../dto/product-response.dto';

export function toProductResponse(p: {
  idProduit: string;
  idGerant: string;
  nomProduit: string;
  barcodeP: string;
  prixP: number;
  imageP: string | null;
  instock: Statut;
  quantite: number;
  poids: number;
  proteins: number;
  glucides: number;
  lipides: number;
  rayon: Emplacement;
  categorie: CategorieProduit;
  evenement: EvenementProduit | null;
  labelsAlimentaires: PreferenceAlimentaire[];
  ingredients: Composants[];
  vectorEmbeddingsP: number[];
  noteGenerale: number;
  nombreAvis:number;
  _count?: { clientProduits: number };
}): ProductResponseDto {
  return {
    idProduit: p.idProduit,
    idGerant: p.idGerant,
    nomProduit: p.nomProduit,
    barcodeP: p.barcodeP,
    prixP: p.prixP,
    imageP: p.imageP,
    instock: p.instock,
    quantite: p.quantite,
    poids: p.poids,
    proteins: p.proteins,
    glucides: p.glucides,
    lipides: p.lipides,
    rayon: p.rayon,
    categorie: p.categorie,
    evenement: p.evenement,
    labelsAlimentaires: p.labelsAlimentaires,
    ingredients: p.ingredients,
    vectorEmbeddingsP: p.vectorEmbeddingsP,
    noteGenerale: p.noteGenerale,
    nombreAvis: p._count?.clientProduits ?? 0,
  };
}