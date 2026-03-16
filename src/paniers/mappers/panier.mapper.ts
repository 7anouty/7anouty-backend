import { PanierResponseDto } from '../dto/panier-response.dto';

export function toPanierResponse(p: {
  idPanier: string;
  idCaddie?: string | null;
  poidsTotale: number;
  dateCreation: Date;
}): PanierResponseDto {
  return {
    idPanier: p.idPanier,
    idCaddie: p.idCaddie ?? null,
    poidsTotale: p.poidsTotale,
    dateCreation: p.dateCreation,
  };
}
