import { ApiProperty } from '@nestjs/swagger';

export class ChatSessionResponseDto {
  @ApiProperty({ example: 'cmsession123' })
  idSession!: string;

  @ApiProperty({ example: 'Salam, wach kayen...' })
  title!: string | null;

  @ApiProperty({ example: '2026-04-06T16:00:00.000Z' })
  updatedAt!: Date;
}
