import { MethodeDePaiement } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateRecuDto {
  @IsString()
  numRecu!: string;

  @IsString()
  idTransaction!: string;

  @IsOptional()
  @Type(() => Date)
  dateR?: Date;

  @IsOptional()
  @Type(() => Date)
  heureR?: Date;

  @IsEnum(MethodeDePaiement)
  methodeDePaiement!: MethodeDePaiement;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix_total!: number;
}
