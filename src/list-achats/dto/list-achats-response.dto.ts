import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class ListAchatsResponseDto {
  idList!: string;
  idClient!: string;
  produits!: ProductResponseDto[];
}
