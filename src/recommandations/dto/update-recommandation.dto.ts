import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateRecommandationDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  scoreAffinite?: number;

  @IsOptional()
  @Type(() => Date)
  dateGeneration?: Date;

  @IsOptional()
  @IsBoolean()
  estConsulte?: boolean;

  @IsOptional()
  @IsString()
  summary?: string;
}
