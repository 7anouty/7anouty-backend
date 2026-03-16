import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class ProduitPanierResponseDto {
  idProduitPanier!: string;
  idProduit!: string;
  idPanier!: string;
  qte!: number;
  prixUnitaire!: number;
  produit!: ProductResponseDto;
}
