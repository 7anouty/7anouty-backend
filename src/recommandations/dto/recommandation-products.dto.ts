import { ArrayNotEmpty, IsArray, IsString } from 'class-validator';

export class RecommandationProductsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  productIds!: string[];
}
