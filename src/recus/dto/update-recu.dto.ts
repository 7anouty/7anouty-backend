import { MethodeDePaiement } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateRecuDto {
  @IsOptional()
  @IsString()
  numRecu?: string;

  @IsOptional()
  @IsString()
  idTransaction?: string;

  @IsOptional()
  @Type(() => Date)
  dateR?: Date;

  @IsOptional()
  @Type(() => Date)
  heureR?: Date;

  @IsOptional()
  @IsEnum(MethodeDePaiement)
  methodeDePaiement?: MethodeDePaiement;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix_total?: number;
}
