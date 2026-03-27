import { MethodeDePaiement } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateRecuDto {
  @ApiProperty({ example: 'REC-20260326-0001' })
  @IsString()
  numRecu!: string;

  @ApiProperty({ example: 'TX-20260326-0001' })
  @IsString()
  idTransaction!: string;

  @ApiPropertyOptional({ example: '2026-03-26T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  dateR?: Date;

  @ApiPropertyOptional({ example: '2026-03-26T12:30:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  heureR?: Date;

  @ApiProperty({ enum: MethodeDePaiement, example: 'CARTE_DE_CREDIT' })
  @IsEnum(MethodeDePaiement)
  methodeDePaiement!: MethodeDePaiement;

  @ApiProperty({ example: 1250 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix_total!: number;
}
