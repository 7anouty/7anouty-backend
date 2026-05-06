import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ChangeCredentialsDto {
  @ApiPropertyOptional({ example: 'JohnDoeee' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ example: 'JohnDoeee' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({ example: 'JohnDoeee' })
  @IsOptional()
  @IsString()
  newPassword?: string;
}
