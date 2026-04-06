import { ApiProperty } from '@nestjs/swagger';

export class ChatMessageResponseDto {
  @ApiProperty({ example: 'cmmessage123' })
  idMessage!: string;

  @ApiProperty({ example: 'user' })
  role!: string;

  @ApiProperty({ example: 'Salam, wach kayen promo?' })
  content!: string;

  @ApiProperty({ example: '2026-04-06T16:00:00.000Z' })
  createdAt!: Date;
}
