import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CheckoutPanierDto {
  @ApiPropertyOptional({ example: 'TX-20260326-0001' })
  @IsOptional()
  @IsString()
  idTransaction?: string;

  @ApiPropertyOptional({ example: 20000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pointsToUse?: number;
}
