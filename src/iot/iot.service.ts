import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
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
import {
  toAllergenAlert,
  toCartStatusResponse,
  toWeightAlert,
} from './mappers/cart-status.mapper';
import { ReportCvErrorDto } from './dto/report-cv-error.dto';
import { AddProductCvDto, DetectionMethod } from './dto/add-product-cv.dto';
import { WalkoutGateway } from './walkout/walkout.gateway';

@Injectable()
export class IotService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly walkoutGateway: WalkoutGateway,
  ) {}
  private readonly logger = new Logger(IotService.name);

  // ─── Cart Authentication ─────────────────────────────────────────────────────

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
        status: 'ACTIVE',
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

    await prisma.$transaction([
      prisma.clientCaddie.deleteMany({
        where: {
          OR: [
            { idClient: user.client.idClient },
            { idCaddie: dto.cartDeviceId },
          ],
        },
      }),
      prisma.clientCaddie.create({
        data: {
          idClient: user.client.idClient,
          idCaddie: dto.cartDeviceId,
        },
      }),
    ]);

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

  // ─── Weight ──────────────────────────────────────────────────────────────────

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
        isStable: dto.isStable ?? true,
      },
    });

    this.walkoutGateway.server
      .to(this.getRoom(dto.idCaddie))
      .emit('weight:update', {
        idCaddie: dto.idCaddie,
        weightKg,
        weightGrams: weightKg * 1000,
        isStable: dto.isStable ?? true,
        capturedAt: reading.capturedAt,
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

  // ─── Cart Status ─────────────────────────────────────────────────────────────

  async getCartStatus(userId: string, idPanier: string) {
    const idClient = await this.ensureClient(userId);

    const panier = await prisma.panier.findFirst({
      where: { idPanier, idClient },
      include: {
        produitPaniers: {
          include: { produit: true },
        },
      },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    return toCartStatusResponse(panier);
  }

  // ─── CV — Internal method called by CvService ────────────────────────────────
  //
  // This does NOT take a userId. CvService is a trusted internal caller —
  // it has already verified the panier exists via the scan session.
  // We look up the client directly from the panier record.

  async addProductCvInternal(
    dto: Omit<AddProductCvDto, 'idPanier'> & { idPanier: string },
  ) {
    // 1. Find panier and its owner
    const panier = await prisma.panier.findUnique({
      where: { idPanier: dto.idPanier },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const idClient = panier.idClient;

    // 2. Find product
    const produit = await prisma.produit.findUnique({
      where: { idProduit: dto.idProduit },
    });

    if (!produit) {
      this.logger.warn(
        `CV detected non-existent product: ${dto.idProduit} (confidence: ${dto.confidence})`,
      );
      throw new NotFoundException(
        'Product not found — CV detection may be incorrect. Please use barcode scanner.',
      );
    }

    if (!produit.instock || produit.quantite < dto.qte) {
      throw new BadRequestException('Product out of stock');
    }

    // 3. Check allergens
    const client = await prisma.client.findUnique({
      where: { idClient },
      select: { allergies: true },
    });

    const allergenAlert = toAllergenAlert(
      (client?.allergies as string[]) || [],
      (produit.ingredients as string[]) || [],
    );

    // 4. Add or update product in panier
    const existing = await prisma.produitPanier.findUnique({
      where: {
        idProduit_idPanier: {
          idProduit: dto.idProduit,
          idPanier: dto.idPanier,
        },
      },
    });

    if (existing) {
      await prisma.produitPanier.update({
        where: {
          idProduit_idPanier: {
            idProduit: dto.idProduit,
            idPanier: dto.idPanier,
          },
        },
        data: { qte: existing.qte + dto.qte },
      });
    } else {
      await prisma.produitPanier.create({
        data: {
          idProduit: dto.idProduit,
          idPanier: dto.idPanier,
          qte: dto.qte,
          prixUnitaire: produit.prixP,
        },
      });
    }

    // 5. Get updated cart
    const updatedPanier = await prisma.panier.findUnique({
      where: { idPanier: dto.idPanier },
      include: {
        produitPaniers: {
          include: { produit: true },
        },
      },
    });

    if (!updatedPanier) {
      throw new NotFoundException('Panier not found after update');
    }

    const cartStatus = toCartStatusResponse(updatedPanier);

    // 6. Weight validation
    const weightAlert = dto.currentWeight
      ? toWeightAlert(cartStatus.expectedWeight, dto.currentWeight)
      : null;

    await prisma.panier.update({
      where: { idPanier: dto.idPanier },
      data: { poidsTotale: cartStatus.total },
    });

    this.logger.log(
      `CV Detection: Product ${produit.nomProduit} added to panier ${dto.idPanier} (confidence: ${dto.confidence})`,
    );

    return {
      product: {
        idProduit: produit.idProduit,
        nomProduit: produit.nomProduit,
        prixP: produit.prixP,
        imageP: produit.imageP,
        barcode: produit.barcodeP,
        poids: produit.poids,
        categorie: produit.categorie,
      },
      allergenAlert,
      cartTotal: cartStatus.total,
      itemCount: cartStatus.itemCount,
      weightAlert,
      cvConfidence: dto.confidence,
      detectionMethod: dto.detectionMethod,
    };
  }

  // ─── CV Error Reporting ───────────────────────────────────────────────────────

  async reportCvError(userId: string, dto: ReportCvErrorDto) {
    const idClient = await this.ensureClient(userId);

    const panier = await prisma.panier.findFirst({
      where: { idPanier: dto.idPanier, idClient },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const actualProduct = await prisma.produit.findUnique({
      where: { barcodeP: dto.actualBarcode },
    });

    if (!actualProduct) {
      throw new NotFoundException('Actual product not found by barcode');
    }

    this.logger.warn(
      `CV ERROR REPORT: Detected ${dto.detectedProductId} (confidence: ${dto.confidence}), ` +
        `Actual: ${actualProduct.idProduit} (${actualProduct.nomProduit})`,
    );

    return {
      message: 'Error report received - model will be retrained',
      reportId: `err_${Date.now()}`,
      status: 'QUEUED_FOR_RETRAINING',
      detectedProduct: dto.detectedProductId,
      actualProduct: {
        idProduit: actualProduct.idProduit,
        nomProduit: actualProduct.nomProduit,
        barcode: actualProduct.barcodeP,
      },
    };
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private async ensureClientOwnsCaddie(userId: string, idCaddie: string) {
    const user = await prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access weight readings');
    }

    const link = await prisma.clientCaddie.findFirst({
      where: { idClient: user.client.idClient, idCaddie },
    });

    if (link) return user.client.idClient;

    const activePanier = await prisma.panier.findFirst({
      where: { idClient: user.client.idClient, idCaddie, order: null },
      select: { idPanier: true },
    });

    if (!activePanier) {
      throw new ForbiddenException(
        'This caddie is not assigned to the current client',
      );
    }

    return user.client.idClient;
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access cart');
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

  private getRoom(idCaddie: string) {
    return `walkout:${idCaddie}`;
  }

  async findProductByName(productName: string) {
    return prisma.produit.findFirst({
      where: {
        nomProduit: {
          equals: productName,
          mode: 'insensitive',
        },
      },
    });
  }

  async removeProductCvInternal(dto: {
    idPanier: string;
    idProduit: string;
  }): Promise<any> {
    const { idPanier, idProduit } = dto;

    const panier = await prisma.panier.findUnique({
      where: { idPanier },
    });

    if (!panier || panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Invalid panier');
    }

    const produitPanier = await prisma.produitPanier.findUnique({
      where: { idProduit_idPanier: { idProduit, idPanier } },
    });

    if (!produitPanier) {
      return { success: false, message: 'Product not in cart' };
    }

    if (produitPanier.qte > 1) {
      await prisma.produitPanier.update({
        where: { idProduit_idPanier: { idProduit, idPanier } },
        data: { qte: produitPanier.qte - 1 },
      });
    } else {
      await prisma.produitPanier.delete({
        where: { idProduit_idPanier: { idProduit, idPanier } },
      });
    }

    const updated = await prisma.panier.findUnique({
      where: { idPanier },
      include: { produitPaniers: { include: { produit: true } } },
    });

    const produit = await prisma.produit.findUnique({
      where: { idProduit },
    });

    this.logger.log(`CV Remove: ${produit?.nomProduit} from ${idPanier}`);

    return {
      success: true,
      product: { idProduit, nomProduit: produit?.nomProduit },
      cartTotal: updated?.poidsTotale || 0,
    };
  }
}
