import { IsString } from 'class-validator';

export class WalkoutEventDto {
  @IsString()
  idCaddie!: string;
}