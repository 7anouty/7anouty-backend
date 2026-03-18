import { IsString } from 'class-validator';

export class NotificationOffreDto {
  @IsString()
  idOffre!: string;
}
