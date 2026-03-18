import { TypeNotif } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateNotificationDto {
  @IsString()
  idClient!: string;

  @IsString()
  titre!: string;

  @IsString()
  contenu!: string;

  @IsEnum(TypeNotif)
  type!: TypeNotif;

  @IsOptional()
  @Type(() => Date)
  dateNotif?: Date;

  @IsOptional()
  @IsBoolean()
  estLue?: boolean;

  @IsOptional()
  @IsString()
  idOffre?: string;
}
