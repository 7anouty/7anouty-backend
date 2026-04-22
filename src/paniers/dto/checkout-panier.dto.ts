import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CheckoutPanierDto {
  @ApiPropertyOptional({ example: 'TX-20260326-0001' })
  @IsOptional()
  @IsString()
  idTransaction?: string;
}
