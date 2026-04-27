import { PanierResponseDto } from '../dto/panier-response.dto';

export function toPanierResponse(p: {
  idPanier: string;
  idCaddie?: string | null;
  poidsTotale: number;
  dateCreation: Date;
  _count?: { produitPaniers: number };
}): PanierResponseDto {
  const count = p._count?.produitPaniers ?? 0;
  return {
    idPanier: p.idPanier,
    idCaddie: p.idCaddie ?? null,
    poidsTotale: p.poidsTotale,
    dateCreation: p.dateCreation,
    isPanier: count > 0,
  };
}
