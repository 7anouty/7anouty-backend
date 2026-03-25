import { Prisma, Produit } from '@prisma/client';
import { toProductResponse } from '../../products/mappers/products.mapper';
import { CreateRecommandationDto } from '../dto/create-recommandation.dto';
import { UpdateRecommandationDto } from '../dto/update-recommandation.dto';
import { RecommandationResponseDto } from '../dto/recommandation-response.dto';

export function toRecommandationResponse(r: {
  idRec: string;
  idClient: string;
  scoreAffinite: number;
  dateGeneration: Date;
  estConsulte: boolean;
  summary: string | null;
  recommandationProduits?: { produit: Produit }[];
}): RecommandationResponseDto {
  return {
    idRec: r.idRec,
    idClient: r.idClient,
    scoreAffinite: r.scoreAffinite,
    dateGeneration: r.dateGeneration,
    estConsulte: r.estConsulte,
    summary: r.summary ?? null,
    produits: r.recommandationProduits
      ? r.recommandationProduits.map((rp) => toProductResponse(rp.produit))
      : [],
  };
}

export function toCreateRecommandationData(
  dto: CreateRecommandationDto,
  dateGeneration: Date,
): Prisma.RecommandationCreateInput {
  return {
    client: { connect: { idClient: dto.idClient } },
    scoreAffinite: dto.scoreAffinite,
    dateGeneration,
    estConsulte: dto.estConsulte ?? false,
    summary: dto.summary ?? null,
  };
}

export function toUpdateRecommandationData(
  dto: UpdateRecommandationDto,
  dateGeneration?: Date,
): Prisma.RecommandationUpdateInput {
  return {
    scoreAffinite: dto.scoreAffinite,
    dateGeneration: dateGeneration ?? undefined,
    estConsulte: dto.estConsulte,
    summary: dto.summary,
  };
}
