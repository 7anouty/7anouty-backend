import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class SendRecuEmailDto {
  @ApiProperty({ example: 'client@7anouty.com' })
  @IsEmail()
  email!: string;
}
