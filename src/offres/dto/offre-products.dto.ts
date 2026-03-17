import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';

export class OffreProductsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];
}
