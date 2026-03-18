import { IsArray, IsOptional, IsString } from 'class-validator';

export class CreateListAchatsDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  productIds?: string[];
}
