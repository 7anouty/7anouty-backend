import { Produit } from '@prisma/client';
import { toProductResponse } from '../../products/mappers/products.mapper';
import { ListAchatsResponseDto } from '../dto/list-achats-response.dto';

export function toListAchatsResponse(
  list: { 
    idList: string;
    nameList: string;
    createdAt: Date;
    updatedAt: Date;
    produits: Produit[] 
  },
  idClient: string,
): ListAchatsResponseDto {
  return {
    idList: list.idList,
    idClient,
    nameList: list.nameList,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
    produits: list.produits.map(toProductResponse),
  };
}