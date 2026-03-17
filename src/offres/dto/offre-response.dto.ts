import { TypeOffre } from '@prisma/client';

export class OffreResponseDto {
  idOffre!: string;
  dateDebut!: Date;
  dateFin!: Date;
  tauxReduction!: number | null;
  prixPromo!: number | null;
  typeOffre!: TypeOffre;
}
