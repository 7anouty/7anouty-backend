import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class ListProduitPanierDto {
  @IsOptional()
  @IsString()
  idProduit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minQte?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxQte?: number;
}
