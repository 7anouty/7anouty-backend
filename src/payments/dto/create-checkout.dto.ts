import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreateCheckoutDto {
  @ApiProperty({ example: 'cmpan123' })
  @IsString()
  idPanier!: string;

  @ApiPropertyOptional({ example: 'Commande 7anouty' })
  @IsOptional()
  @IsString()
  description?: string;
}