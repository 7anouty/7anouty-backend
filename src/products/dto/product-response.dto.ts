import { CategorieProduit, Composants, Emplacement, PreferenceAlimentaire } from '@prisma/client';

export class ProductResponseDto {
  idProduit!: string;
  nomProduit!: string;
  barcodeP!: string;
  prixP!: number;
  imageP!: string | null;
  instock!: boolean;
  quantite!: number;
  poids!: number;
  rayon!: Emplacement;
  categorie!: CategorieProduit;
  labelsAlimentaires!: PreferenceAlimentaire[];
  ingredients!: Composants[];
  vectorEmbeddingsP!: number[];
  noteGenerale!: number;
}
