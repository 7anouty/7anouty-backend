import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SendChatDto {
  @ApiProperty({ example: 'Salam, wach kayen promo?' })
  @IsString()
  @MaxLength(4000)
  message!: string;

  @ApiPropertyOptional({ example: 'cmsession123' })
  @IsOptional()
  @IsString()
  sessionId?: string;
}
