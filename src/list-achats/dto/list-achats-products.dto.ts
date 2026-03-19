import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export class ListAchatsProductsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];
}
