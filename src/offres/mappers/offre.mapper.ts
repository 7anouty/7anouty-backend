import { Prisma } from '@prisma/client';
import { CreateOffreDto } from '../dto/create-offre.dto';
import { UpdateOffreDto } from '../dto/update-offre.dto';
import { OffreResponseDto } from '../dto/offre-response.dto';

export function toOffreResponse(o: {
  idOffre: string;
  titreOffre: string;
  dateDebut: Date;
  dateFin: Date;
  tauxReduction: number | null;
  ancienPrix: number | null;
  prixPromo: number | null;
  offreImg: string | null;
  productIds?: {
    productIds: any;
  }[];
}): OffreResponseDto {
  return {
    idOffre: o.idOffre,
    titreOffre:o.titreOffre,
    dateDebut: o.dateDebut,
    dateFin: o.dateFin,
    tauxReduction: o.tauxReduction,
    ancienPrix: o.ancienPrix,
    prixPromo: o.prixPromo,
    offreImg: o.offreImg,
    productIds: o.productIds?.map((po) => po.productIds) ?? [],
  };
}

export function toCreateOffreData(
  dto: CreateOffreDto,
  dateDebut: Date,
  dateFin: Date,
): Prisma.OffreCreateInput {
  return {
    titreOffre:dto.titreOffre,
    dateDebut,
    dateFin,
    tauxReduction: dto.tauxReduction ?? null,
    ancienPrix: dto.ancienPrix ?? null,
    prixPromo: dto.prixPromo ?? null,
    produitOffres: dto.productIds
      ? {
          create: dto.productIds.map((idProduit) => ({
            produit: {
              connect: { idProduit },
            },
          })),
        }
      : undefined,
  };
}

export function toUpdateOffreData(
  dto: UpdateOffreDto,
  dateDebut?: Date,
  dateFin?: Date,
): Prisma.OffreUpdateInput {
  return {
    titreOffre: dto.titreOffre ?? undefined,
    dateDebut: dateDebut ?? undefined,
    dateFin: dateFin ?? undefined,
    tauxReduction: dto.tauxReduction,
    ancienPrix: dto.ancienPrix,
    prixPromo: dto.prixPromo,

    produitOffres: dto.productIds
      ? {
          deleteMany: {}, 
          create: dto.productIds.map((idProduit) => ({
            produit: {
              connect: { idProduit },
            },
          })),
        }
      : undefined,
  };
}
