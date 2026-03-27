import { TypeNotif } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class UpdateNotificationDto {
  @ApiPropertyOptional({ example: 'Offre du jour' })
  @IsOptional()
  @IsString()
  titre?: string;

  @ApiPropertyOptional({ example: 'Nouvelle promo disponible.' })
  @IsOptional()
  @IsString()
  contenu?: string;

  @ApiPropertyOptional({ enum: TypeNotif, example: 'SUCCES' })
  @IsOptional()
  @IsEnum(TypeNotif)
  type?: TypeNotif;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateNotif?: Date;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  estLue?: boolean;

  @ApiPropertyOptional({ example: 'cmoffre123' })
  @IsOptional()
  @IsString()
  idOffre?: string;
}
