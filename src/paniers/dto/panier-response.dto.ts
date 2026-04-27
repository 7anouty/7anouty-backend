export class PanierResponseDto {
  idPanier!: string;
  idCaddie?: string | null;
  poidsTotale!: number;
  dateCreation!: Date;
  isPanier!: boolean;
}
