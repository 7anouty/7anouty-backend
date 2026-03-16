import { Prisma, TypeOffre } from '@prisma/client';
import { CreateOffreDto } from '../dto/create-offre.dto';
import { UpdateOffreDto } from '../dto/update-offre.dto';
import { OffreResponseDto } from '../dto/offre-response.dto';

export function toOffreResponse(o: {
  idOffre: string;
  dateDebut: Date;
  dateFin: Date;
  tauxReduction: number | null;
  prixPromo: number | null;
  typeOffre: TypeOffre;
}): OffreResponseDto {
  return {
    idOffre: o.idOffre,
    dateDebut: o.dateDebut,
    dateFin: o.dateFin,
    tauxReduction: o.tauxReduction,
    prixPromo: o.prixPromo,
    typeOffre: o.typeOffre,
  };
}

export function toCreateOffreData(
  dto: CreateOffreDto,
  dateDebut: Date,
  dateFin: Date,
): Prisma.OffreCreateInput {
  return {
    dateDebut,
    dateFin,
    tauxReduction: dto.tauxReduction ?? null,
    prixPromo: dto.prixPromo ?? null,
    typeOffre: dto.typeOffre,
  };
}

export function toUpdateOffreData(
  dto: UpdateOffreDto,
  dateDebut?: Date,
  dateFin?: Date,
): Prisma.OffreUpdateInput {
  return {
    dateDebut: dateDebut ?? undefined,
    dateFin: dateFin ?? undefined,
    tauxReduction: dto.tauxReduction,
    prixPromo: dto.prixPromo,
    typeOffre: dto.typeOffre,
  };
}
