import { ProductResponseDto } from '../../products/dto/product-response.dto';

export class RecommandationResponseDto {
  idRec!: string;
  idClient!: string;
  scoreAffinite!: number;
  dateGeneration!: Date;
  estConsulte!: boolean;
  summary!: string | null;
  produits!: ProductResponseDto[];
}
