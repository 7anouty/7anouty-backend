import { Type } from 'class-transformer';
import { IsInt, IsString, Min } from 'class-validator';

export class AddProduitPanierDto {
  @IsString()
  idProduit!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  qte!: number;
}
