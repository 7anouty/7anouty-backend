import { MethodeDePaiement } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class CheckoutPanierDto {
  @IsEnum(MethodeDePaiement)
  methodeDePaiement!: MethodeDePaiement;

  @IsOptional()
  @IsString()
  idTransaction?: string;
}
