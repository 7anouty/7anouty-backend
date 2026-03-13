import { MethodeDePaiement } from '@prisma/client';
import { CreateRecuDto } from '../dto/create-recu.dto';
import { UpdateRecuDto } from '../dto/update-recu.dto';
import { RecuResponseDto } from '../dto/recu-response.dto';

export function toCreateRecuData(dto: CreateRecuDto) {
  return {
    numRecu: dto.numRecu,
    idTransaction: dto.idTransaction,
    dateR: dto.dateR ?? new Date(),
    heureR: dto.heureR ?? new Date(),
    methodeDePaiement: dto.methodeDePaiement,
    prix_total: dto.prix_total,
  };
}

export function toUpdateRecuData(dto: UpdateRecuDto) {
  return {
    numRecu: dto.numRecu,
    idTransaction: dto.idTransaction,
    dateR: dto.dateR,
    heureR: dto.heureR,
    methodeDePaiement: dto.methodeDePaiement,
    prix_total: dto.prix_total,
  };
}


export function toRecuResponse(recu: {
  idRecu: string;
  numRecu: string;
  idTransaction: string;
  dateR: Date;
  heureR: Date;
  methodeDePaiement: MethodeDePaiement;
  prix_total: number;
}): RecuResponseDto {
  return {
    idRecu: recu.idRecu,
    numRecu: recu.numRecu,
    idTransaction: recu.idTransaction,
    dateR: recu.dateR,
    heureR: recu.heureR,
    methodeDePaiement: recu.methodeDePaiement,
    prix_total: recu.prix_total,
  };
}

