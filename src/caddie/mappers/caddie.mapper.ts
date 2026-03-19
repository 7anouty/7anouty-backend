import { CaddieResponseDto } from '../dto/caddie-response.dto';

export function toCaddieResponse(
  c: { idCaddie: string; dateCreation: Date },
  idClient?: string | null,
): CaddieResponseDto {
  return {
    idCaddie: c.idCaddie,
    dateCreation: c.dateCreation,
    idClient: idClient ?? null,
  };
}
