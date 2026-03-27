import { ApiProperty } from '@nestjs/swagger';

export class CaddieResponseDto {
  @ApiProperty({ example: 'cmcad123' })
  idCaddie!: string;

  @ApiProperty({ example: '2026-03-26T00:00:00.000Z' })
  dateCreation!: Date;

  @ApiProperty({ example: 'cmclient123', nullable: true })
  idClient!: string | null;
}
