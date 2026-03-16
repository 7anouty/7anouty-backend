import { TypeNotif } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class UpdateNotificationDto {
  @IsOptional()
  @IsString()
  titre?: string;

  @IsOptional()
  @IsString()
  contenu?: string;

  @IsOptional()
  @IsEnum(TypeNotif)
  type?: TypeNotif;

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
