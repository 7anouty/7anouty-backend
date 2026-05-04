import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class ScanProductDto {
  @ApiProperty({ example: 'cmpan123' })
  @IsString()
  idPanier!: string;

  @ApiProperty({ example: 'base64-image-string' })
  @IsString()
  image!: string;
}