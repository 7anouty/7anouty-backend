import { IsString } from 'class-validator';

export class SubscribeWalkoutDto {
  @IsString()
  idCaddie!: string;
}
