import { Poste } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export class ListEmployeesDto {
  @IsOptional()
  @IsEnum(Poste)
  poste?: Poste;
}
