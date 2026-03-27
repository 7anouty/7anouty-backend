import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ example: '7f3a1c...token...' })
  @IsString()
  @MinLength(10)
  token!: string;
}
