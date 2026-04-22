import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class AuthenticateCartDto {
  @ApiProperty({
    example: '7ANOUTY:USER:cmusr123:1681769600:signature',
    description: 'QR code scanned from customer phone',
  })
  @IsString()
  qrCode!: string;

  @ApiProperty({
    example: 'CART-001',
    description: 'Physical cart device identifier',
  })
  @IsString()
  cartDeviceId!: string;
}