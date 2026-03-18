import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateListAchatsDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  productIds?: string[];
}
