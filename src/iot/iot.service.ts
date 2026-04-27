import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CategorieProduit, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { AuthenticateCartDto } from './dto/authenticate-cart.dto';
import { GetLatestWeightDto } from './dto/get-latest-weight.dto';
import { RecordWeightDto } from './dto/record-weight.dto';
import {
  toAuthenticateCartJwtPayload,
  toAuthenticateCartResponse,
} from './mappers/authenticate-cart.mapper';
import {
  toWeightForProductResponse,
  toWeightResponse,
} from './mappers/weight.mapper';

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
      toAuthenticateCartJwtPayload(
        { ...user, client: user.client! },
        panier,
        dto.cartDeviceId,
      ),
    );

    return toAuthenticateCartResponse(
      { ...user, client: user.client! },
      panier,
      token,
    );
  }

  async recordWeight(dto: RecordWeightDto) {
    const caddie = await prisma.caddie.findUnique({
      where: { idCaddie: dto.idCaddie },
    });

    if (!caddie) {
      throw new NotFoundException('Caddie not found');
    }

    const weightKg = this.normalizeWeightToKg(dto.weight, dto.unit ?? 'kg');

    const reading = await prisma.weightReading.create({
      data: {
        idCaddie: dto.idCaddie,
        weightKg,
        rawWeight: dto.rawWeight,
        isStable: dto.isStable ?? true,
        source: dto.source ?? 'HX711',
      },
    });

    return toWeightResponse(reading);
  }

  async getLatestWeightForApp(
    userId: string,
    idCaddie: string,
    query: GetLatestWeightDto,
  ) {
    await this.ensureClientOwnsCaddie(userId, idCaddie);

    const reading = await prisma.weightReading.findFirst({
      where: {
        idCaddie,
        ...(query.stableOnly === false ? {} : { isStable: true }),
      },
      orderBy: { capturedAt: 'desc' },
    });

    if (!reading) {
      throw new NotFoundException('No weight reading found for this caddie');
    }

    if (!query.idProduit) {
      return toWeightResponse(reading);
    }

    const produit = await prisma.produit.findUnique({
      where: { idProduit: query.idProduit },
    });

    if (!produit) {
      throw new NotFoundException('Produit not found');
    }

    if (produit.categorie !== CategorieProduit.FRUITS_LEGUMES) {
      throw new BadRequestException(
        'Weight sensor applies only to FRUITS_LEGUMES products',
      );
    }

    return toWeightForProductResponse(reading, produit);
  }

  private async ensureClientOwnsCaddie(userId: string, idCaddie: string) {
    const user = await prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access weight readings');
    }

    const link = await prisma.clientCaddie.findFirst({
      where: {
        idClient: user.client.idClient,
        idCaddie,
      },
    });

    if (!link) {
      throw new ForbiddenException('This caddie is not assigned to the current client');
    }

    return user.client.idClient;
  }

  private normalizeWeightToKg(weight: number, unit: 'kg' | 'g') {
    const normalized = unit === 'g' ? weight / 1000 : weight;

    if (!Number.isFinite(normalized) || normalized < 0) {
      throw new BadRequestException('Invalid weight value');
    }

    return Number(normalized.toFixed(3));
  }

  private decodeQRCode(qrCode: string) {
    const parts = qrCode.split(':');

    if (parts[0] !== '7ANOUTY' || parts[1] !== 'USER') {
      throw new UnauthorizedException('Invalid QR code format');
    }

    return { userId: parts[2] };
  }
}
