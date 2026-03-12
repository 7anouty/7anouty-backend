import { MethodeDePaiement } from '@prisma/client';

export class RecuResponseDto {
  idRecu!: string;
  numRecu!: string;
  idTransaction!: string;
  dateR!: Date;
  heureR!: Date;
  methodeDePaiement!: MethodeDePaiement;
  prix_total!: number;
}
