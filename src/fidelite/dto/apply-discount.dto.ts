import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsString, Max, Min } from 'class-validator';

export class ApplyDiscountDto {
  @ApiProperty({ example: 10000 })
  @Type(() => Number)
  @IsNumber()
  @Min(10000)
  pointsToUse!: number;

  @ApiProperty({ example: 'cmpan123', description: 'Panier ID' })
  @IsString()
  idPanier!: string;
}
