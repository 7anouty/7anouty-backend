import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { prisma } from '../prisma.client';
import { AuthenticateCartDto } from './dto/authenticate-cart.dto';
import {
  toAuthenticateCartJwtPayload,
  toAuthenticateCartResponse,
} from './mappers/authenticate-cart.mapper';

@Injectable()
export class IotService {
  constructor(private readonly jwtService: JwtService) {}

  async authenticateCart(dto: AuthenticateCartDto) {
    const qrData = this.decodeQRCode(dto.qrCode);

    const user = await prisma.utilisateur.findUnique({
      where: { idUtilisateur: qrData.userId },
      include: { client: true },
    });

    if (!user || !user.client) {
      throw new UnauthorizedException('Invalid QR code');
    }

    let panier = await prisma.panier.findFirst({
      where: {
        idClient: user.client.idClient,
        idCaddie: dto.cartDeviceId,
        order: null,
      },
    });

    if (!panier) {
      panier = await prisma.panier.create({
        data: {
          idClient: user.client.idClient,
          idCaddie: dto.cartDeviceId,
          poidsTotale: 0,
        },
      });
    }

    const token = this.jwtService.sign(
      toAuthenticateCartJwtPayload({ ...user, client: user.client! }, panier, dto.cartDeviceId),
    );

    return toAuthenticateCartResponse(
      { ...user, client: user.client! },
      panier,
      token,
    );
  }

  private decodeQRCode(qrCode: string) {
    const parts = qrCode.split(':');

    if (parts[0] !== '7ANOUTY' || parts[1] !== 'USER') {
      throw new UnauthorizedException('Invalid QR code format');
    }

    return { userId: parts[2] };
  }
}