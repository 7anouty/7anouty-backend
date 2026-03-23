import { IsString } from 'class-validator';

export class UseCaddieDto {
  @IsString()
  idCaddie!: string;
}
