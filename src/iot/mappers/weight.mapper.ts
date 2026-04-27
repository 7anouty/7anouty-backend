import { CategorieProduit } from '@prisma/client';
import { WeightForProductResponseDto, WeightResponseDto } from '../dto/weight-response.dto';

export function toWeightResponse(reading: {
  idWeightReading: string;
  idCaddie: string;
  weightKg: number;
  isStable: boolean;
  source?: string | null;
  capturedAt: Date;
}): WeightResponseDto {
  return {
    idWeightReading: reading.idWeightReading,
    idCaddie: reading.idCaddie,
    weightKg: reading.weightKg,
    weightGrams: Math.round(reading.weightKg * 1000),
    isStable: reading.isStable,
    source: reading.source ?? null,
    capturedAt: reading.capturedAt,
  };
}

export function toWeightForProductResponse(
  reading: {
    idWeightReading: string;
    idCaddie: string;
    weightKg: number;
    isStable: boolean;
    source?: string | null;
    capturedAt: Date;
  },
  product: {
    idProduit: string;
    nomProduit: string;
    categorie: CategorieProduit;
    prixP: number;
  },
): WeightForProductResponseDto {
  const estimatedSubtotal = Number((reading.weightKg * product.prixP).toFixed(2));

  return {
    ...toWeightResponse(reading),
    idProduit: product.idProduit,
    nomProduit: product.nomProduit,
    categorie: product.categorie,
    prixP: product.prixP,
    estimatedSubtotal,
  };
}
