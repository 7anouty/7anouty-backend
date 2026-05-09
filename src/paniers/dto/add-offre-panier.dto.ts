import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Min } from 'class-validator';

export class AddOffrePanierDto {
  @ApiProperty({ example: 'cmovncc4z0000e0wjnzg3xzsy' })
  @IsString()
  idOffre!: string;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  qteOffre!: number;
}