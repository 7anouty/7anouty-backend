import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'johnDoe' })
  @IsString()
  username!: string;

  @ApiProperty({ example: 'P@ssw0rd1' })
  @IsString()
  password!: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  rememberMe?: boolean;
}
