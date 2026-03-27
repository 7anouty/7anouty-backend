import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MethodeDePaiement } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class CheckoutPanierDto {
  @ApiProperty({ enum: MethodeDePaiement, example: 'CARTE_DE_CREDIT' })
  @IsEnum(MethodeDePaiement)
  methodeDePaiement!: MethodeDePaiement;

  @ApiPropertyOptional({ example: 'TX-20260326-0001' })
  @IsOptional()
  @IsString()
  idTransaction?: string;
}
