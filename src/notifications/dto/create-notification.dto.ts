import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class CreateNotificationDto {
  @ApiProperty({ example: 'cmclient123' })
  @IsString()
  idClient!: string;

  @ApiProperty({ example: 'Bienvenue' })
  @IsString()
  titre!: string;

  @ApiProperty({ example: 'Merci d’avoir rejoint 7anouty.' })
  @IsString()
  contenu!: string;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateNotif?: Date;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  estLue?: boolean;

  @ApiPropertyOptional({ example: 'cmoffre123' })
  @IsOptional()
  @IsString()
  idOffre?: string;
}
