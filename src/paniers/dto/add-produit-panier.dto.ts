import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, Min } from 'class-validator';

export class AddProduitPanierDto {
  @ApiProperty({ example: 'cmprod123' })
  @IsString()
  idProduit!: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  qte!: number;
}
