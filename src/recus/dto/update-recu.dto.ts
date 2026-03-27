import { MethodeDePaiement } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateRecuDto {
  @ApiPropertyOptional({ example: 'REC-20260326-0001' })
  @IsOptional()
  @IsString()
  numRecu?: string;

  @ApiPropertyOptional({ example: 'TX-20260326-0001' })
  @IsOptional()
  @IsString()
  idTransaction?: string;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateR?: Date;

  @ApiPropertyOptional({ example: '2026-03-26T12:30:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  heureR?: Date;

  @ApiPropertyOptional({ enum: MethodeDePaiement, example: 'CARTE_DE_CREDIT' })
  @IsOptional()
  @IsEnum(MethodeDePaiement)
  methodeDePaiement?: MethodeDePaiement;

  @ApiPropertyOptional({ example: 1250 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix_total?: number;
}
