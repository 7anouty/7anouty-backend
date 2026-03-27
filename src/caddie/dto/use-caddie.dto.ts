import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UseCaddieDto {
  @ApiProperty({ example: 'cmcad123' })
  @IsString()
  idCaddie!: string;
}
