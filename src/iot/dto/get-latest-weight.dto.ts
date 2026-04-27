import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class GetLatestWeightDto {
  @ApiPropertyOptional({
    example: 'cmprod123',
    description: 'Optional product id. If provided, backend validates FRUITS_LEGUMES.',
  })
  @IsOptional()
  @IsString()
  idProduit?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Return only stable readings by default',
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  stableOnly?: boolean = true;
}
