import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class RateProductDto {
  @ApiProperty({ example: 4, description: 'Rating between 1 and 5' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  note!: number;
}