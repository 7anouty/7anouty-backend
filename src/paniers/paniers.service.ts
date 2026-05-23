import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InteractionType, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { CreatePanierDto } from './dto/create-panier.dto';
import { UpdatePanierDto } from './dto/update-panier.dto';
import { UpdateProduitPanierDto } from './dto/update-produit-panier.dto';
import { AddProduitPanierDto } from './dto/add-produit-panier.dto';
import { toRecuResponse } from '../recus/mappers/recu.mapper';
import { CheckoutPanierDto } from './dto/checkout-panier.dto';
import { toPanierResponse } from './mappers/panier.mapper';
import { toProduitPanierResponse } from './mappers/produit-panier.mapper';
import { ListProduitPanierDto } from './dto/list-produit-panier.dto';
import { FideliteService } from '../fidelite/fidelite.service';
import { JwtService } from '@nestjs/jwt';
import { ProduitPanierResponseDto } from './dto/produit-panier-response.dto';
import { WalkoutGateway } from '../iot/walkout/walkout.gateway';
import { PaymentsService } from '../payments/payments.service';
import { RecommandationsService } from '../recommandations/recommandations.service';
import { RecommendationQueryDto } from '../recommandations/dto/recommendation-query.dto';
import { InteractionService } from '../recommandations/interaction/interaction.service';

type PanierItemResponse =
  | { type: 'PRODUIT'; data: ProduitPanierResponseDto }
  | { type: 'OFFRE'; data: any };
@Injectable()
export class PaniersService {
  private readonly prisma = prisma;
  constructor(
    private readonly fideliteService: FideliteService,
    private readonly jwtService: JwtService,
    private readonly walkoutGateway: WalkoutGateway,
    private readonly paymentsService: PaymentsService,
    private readonly recommandationsService: RecommandationsService,
    private readonly interactionService: InteractionService,
  ) {}
  async create(userId: string, dto: CreatePanierDto) {
    const idClient = await this.ensureClient(userId);
    const existing = await this.prisma.panier.findFirst({
      where: {
        idClient,
        status: 'ACTIVE',
      },
    });
    if (existing) {
      const updated = await this.prisma.panier.update({
        where: {
          idPanier: existing.idPanier,
        },
        data: {
          idCaddie: dto.idCaddie,
        },
        include: {
          _count: {
            select: {
              produitPaniers: true,
            },
          },
        },
      });

      return toPanierResponse(updated);
    }
    const panier = await this.prisma.panier.create({
      data: {
        idClient,
        idCaddie: dto.idCaddie,
        poidsTotale: dto.poidsTotale ?? 0,
        status: 'ACTIVE',
      },
      include: {
        _count: {
          select: {
            produitPaniers: true,
          },
        },
      },
    });
    return toPanierResponse(panier);
  }

  async findAll(userId: string) {
    const idClient = await this.ensureClient(userId);

    const paniers = await this.prisma.panier.findMany({
      where: { idClient },
      orderBy: { dateCreation: 'desc' },
      include: {
        _count: {
          select: {
            produitPaniers: true,
          },
        },
      },
    });
    return paniers.map(toPanierResponse);
  }

  async findOne(userId: string, idPanier: string) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
      include: {
        _count: {
          select: {
            produitPaniers: true,
          },
        },
      },
    });

    if (!panier) throw new NotFoundException('Panier not found');
    return toPanierResponse(panier);
  }

  async update(userId: string, idPanier: string, dto: UpdatePanierDto) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient, status: 'ACTIVE' },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const paniers = await this.prisma.panier.update({
      where: { idPanier },
      data: {
        poidsTotale: dto.poidsTotale,
        idCaddie: dto.idCaddie,
      },
      include: {
        _count: {
          select: {
            produitPaniers: true,
          },
        },
      },
    });
    return toPanierResponse(paniers);
  }

  async remove(userId: string, idPanier: string) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    await this.prisma.panier.delete({
      where: { idPanier },
    });

    return { message: 'Panier deleted successfully' };
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can manage paniers');
    }

    return user.client.idClient;
  }

  private async ensureClientOrCaissier(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true, employe: true },
    });

    if (!user) throw new ForbiddenException('User not found');

    if (user.role === RoleUtilisateur.CLIENT && user.client) {
      return user.client.idClient;
    }

    if (
      user.role === RoleUtilisateur.EMPLOYE &&
      user.employe?.poste === 'CAISSIER'
    ) {
      return user.idUtilisateur;
    }

    throw new ForbiddenException('Only CLIENT or CAISSIER allowed');
  }

  private async validateAccessAndGetClientId(
    userId: string,
    clientIdParam?: string,
  ): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true, employe: true },
    });

    if (!user) throw new ForbiddenException('User not found');

    // CLIENT: use own client id
    if (user.role === RoleUtilisateur.CLIENT) {
      if (!user.client) throw new ForbiddenException('Client profile missing');
      return user.client.idClient;
    }

    // CAISSIER: use provided client id
    if (
      user.role === RoleUtilisateur.EMPLOYE &&
      user.employe?.poste === 'CAISSIER'
    ) {
      if (!clientIdParam) {
        throw new BadRequestException(
          'CAISSIER must provide clientId as query param',
        );
      }
      const client = await this.prisma.client.findUnique({
        where: { idClient: clientIdParam },
      });
      if (!client) throw new NotFoundException('Client not found');
      return clientIdParam;
    }

    throw new ForbiddenException('Only CLIENT or CAISSIER allowed');
  }

  async addProduitToPanier(
    userId: string,
    idPanier: string,
    dto: AddProduitPanierDto,
    query: RecommendationQueryDto,
    clientIdParam?: string, // ← ADD THIS
  ) {
    // Get user info to check role
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true, employe: true },
    });

    if (!user) throw new ForbiddenException('User not found');

    const idClient = await this.validateAccessAndGetClientId(
      userId,
      clientIdParam,
    );
    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');

    const produit = await this.prisma.produit.findUnique({
      where: { idProduit: dto.idProduit },
    });
    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }
    if (!produit) throw new NotFoundException('Produit not found');

    if (produit.instock === 'RUPTURE' || produit.quantite < dto.qte) {
      throw new ForbiddenException('Not enough stock');
    }

    const existing = await this.prisma.produitPanier.findUnique({
      where: { idProduit_idPanier: { idProduit: dto.idProduit, idPanier } },
    });

    if (existing) {
      await this.prisma.produitPanier.update({
        where: { idProduit_idPanier: { idProduit: dto.idProduit, idPanier } },
        data: {
          qte: existing.qte + dto.qte,
        },
      });
    } else {
      await this.prisma.produitPanier.create({
        data: {
          idProduit: dto.idProduit,
          idPanier,
          qte: dto.qte,
          prixUnitaire: produit.prixP,
        },
      });
    }

    const panierUpdated = await this.recomputePanierTotals(idPanier);
    await this.interactionService.logInteraction(
      idClient,
      produit.idProduit,
      InteractionType.CART_ADD,
      2,
    );
    const recommendations =
      await this.recommandationsService.buildTriggeredRecommendationForPanier(
        userId,
        idPanier,
        query,
      );

    return {
      panier: panierUpdated,
      recommendations,
    };
  }

  async updateProduitInPanier(
    userId: string,
    idPanier: string,
    idProduit: string,
    dto: UpdateProduitPanierDto,
    query: RecommendationQueryDto,
  ) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');
    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }
    const item = await this.prisma.produitPanier.findUnique({
      where: { idProduit_idPanier: { idProduit, idPanier } },
    });
    if (!item) throw new NotFoundException('ProduitPanier not found');

    if (dto.qte !== undefined) {
      const produit = await this.prisma.produit.findUnique({
        where: { idProduit },
      });
      if (!produit) throw new NotFoundException('Produit not found');
      if (produit.instock === 'RUPTURE' || produit.quantite < dto.qte) {
        throw new ForbiddenException('Not enough stock');
      }
    }

    await this.prisma.produitPanier.update({
      where: { idProduit_idPanier: { idProduit, idPanier } },
      data: {
        qte: dto.qte,
      },
    });

    const panierUpdated = await this.recomputePanierTotals(idPanier);

    const recommendations =
      await this.recommandationsService.buildTriggeredRecommendationForPanier(
        userId,
        idPanier,
        query,
      );

    return {
      panier: panierUpdated,
      recommendations,
    };
  }

  async removeProduitFromPanier(
    userId: string,
    idPanier: string,
    idProduit: string,
    query: RecommendationQueryDto,
    clientIdParam?: string, // ← ADD THIS
  ) {
    // Get user info to check role
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true, employe: true },
    });

    if (!user) throw new ForbiddenException('User not found');

    const idClient = await this.validateAccessAndGetClientId(
      userId,
      clientIdParam,
    );
    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');
    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }
    // First check if product exists in panier
    const item = await this.prisma.produitPanier.findUnique({
      where: { idProduit_idPanier: { idProduit, idPanier } },
    });

    if (!item) {
      throw new NotFoundException(
        `Product ${idProduit} not found in panier ${idPanier}`,
      );
    }

    // Now safe to delete
    await this.prisma.produitPanier.delete({
      where: { idProduit_idPanier: { idProduit, idPanier } },
    });

    const panierUpdated = await this.recomputePanierTotals(idPanier);

    const recommendations =
      await this.recommandationsService.buildTriggeredRecommendationForPanier(
        userId,
        idPanier,
        query,
      );

    return {
      panier: panierUpdated,
      recommendations,
    };
  }

  async removeOffreFromPanier(
    userId: string,
    idPanier: string,
    idOffre: string,
  ) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });

    if (!panier) throw new NotFoundException('Panier not found');
    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }

    await this.prisma.offrePanier.delete({
      where: {
        idOffre_idPanier: { idOffre, idPanier },
      },
    });

    return this.recomputePanierTotals(idPanier);
  }

  async listProduitsPanier(
    userId: string,
    idPanier: string,
    filters?: ListProduitPanierDto,
  ) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');

    const where: any = {
      idPanier,
      ...(filters?.idProduit ? { idProduit: filters.idProduit } : {}),
      ...(filters?.minQte !== undefined || filters?.maxQte !== undefined
        ? {
            qte: {
              ...(filters?.minQte !== undefined ? { gte: filters.minQte } : {}),
              ...(filters?.maxQte !== undefined ? { lte: filters.maxQte } : {}),
            },
          }
        : {}),
    };

    const [produitItems, offreItems] = await this.prisma.$transaction([
      this.prisma.produitPanier.findMany({
        where,
        include: { produit: true },
      }),
      this.prisma.offrePanier.findMany({
        where: { idPanier },
        include: { offre: true },
      }),
    ]);
    return [
      ...produitItems.map((p) => ({
        type: 'PRODUIT' as const,
        data: toProduitPanierResponse(p),
      })),
      ...offreItems.map((o) => ({
        type: 'OFFRE' as const,
        data: {
          idOffre: o.idOffre,
          titre: o.offre.titreOffre,
          qte: o.qteOffre,
          prixTotal: o.prixTotalOffre,
          image: o.offre.offreImg,
        },
      })),
    ];
  }

  private async recomputePanierTotals(idPanier: string) {
    const [produitItems, offreItems] = await this.prisma.$transaction([
      this.prisma.produitPanier.findMany({ where: { idPanier } }),
      this.prisma.offrePanier.findMany({ where: { idPanier } }),
    ]);

    const productTotal = produitItems.reduce(
      (sum, i) => sum + i.qte * i.prixUnitaire,
      0,
    );

    const offerTotal = offreItems.reduce((sum, o) => sum + o.prixTotalOffre, 0);

    const subtotal = productTotal + offerTotal;

    const panier = await this.prisma.panier.findUnique({
      where: { idPanier },
    });
    const discountPercent = panier?.discountAppliedPercent ?? 0;

    const discount = (subtotal * discountPercent) / 100;
    const finalPrice = subtotal - discount;
    const updated = await this.prisma.panier.update({
      where: { idPanier },
      data: {
        finalPrice: finalPrice,
      },
      include: {
        _count: {
          select: {
            produitPaniers: true,
          },
        },
      },
    });

    return toPanierResponse(updated);
  }

  async checkoutPanier(userId: string, idPanier: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    let panier;

    // CLIENT => only own panier
    if (user.role === RoleUtilisateur.CLIENT) {
      if (!user.client) {
        throw new ForbiddenException('Client profile missing');
      }

      panier = await this.prisma.panier.findFirst({
        where: {
          idPanier,
          idClient: user.client.idClient,
        },
      });
    }

    // EMPLOYEE / ADMIN => any panier
    else if (
      user.role === RoleUtilisateur.EMPLOYE ||
      user.role === RoleUtilisateur.GERANT
    ) {
      panier = await this.prisma.panier.findUnique({
        where: { idPanier },
      });
    } else {
      throw new ForbiddenException('You are not allowed to checkout paniers');
    }

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const idClient = panier.idClient;

    const existingLink = await this.prisma.recuPanier.findUnique({
      where: { idPanier },
    });

    if (existingLink) {
      throw new BadRequestException('Panier already checked out');
    }

    if (panier.status !== 'ACTIVE') {
      throw new BadRequestException('Panier is not active');
    }

    const [produitItems, offreItems] = await this.prisma.$transaction([
      this.prisma.produitPanier.findMany({
        where: { idPanier },
      }),
      this.prisma.offrePanier.findMany({
        where: { idPanier },
      }),
    ]);

    const productTotal = produitItems.reduce(
      (sum, i) => sum + i.qte * i.prixUnitaire,
      0,
    );

    const offerTotal = offreItems.reduce((sum, o) => sum + o.prixTotalOffre, 0);

    const subtotal = productTotal + offerTotal;

    const finalPrice = panier.finalPrice ?? subtotal;

    const discountApplied = subtotal - finalPrice;

    const pointsDeducted = panier.pointsUsedForDiscount ?? 0;

    const pointsEarned = Math.max(0, Math.floor(finalPrice));

    if (pointsEarned > 0) {
      await this.fideliteService.awardPointsForCheckout(
        idClient,
        finalPrice,
        idPanier,
      );
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const random = Math.floor(1000 + Math.random() * 9000);

    const idTransaction = `TX-${dateStr}-${random}`;

    const order = await this.paymentsService.upsertPendingOrder(
      this.prisma,
      idClient,
      idPanier,
      finalPrice,
    );

    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { solde: true },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    if (client.solde < finalPrice) {
      throw new BadRequestException('Insufficient wallet balance');
    }

    const updatedClient = await this.prisma.client.update({
      where: { idClient },
      data: {
        solde: {
          decrement: finalPrice,
        },
      },
      select: {
        solde: true,
      },
    });

    const finalized = await this.paymentsService.finalizePaidOrder(
      this.prisma,
      order.idOrder,
      {
        idTransaction,
        clearCheckoutFields: true,
      },
    );
    // ─────────────────────────────────────────────────────────
    // NEW: Log PURCHASE interaction for each product
    // ─────────────────────────────────────────────────────────
    for (const item of produitItems) {
      await this.interactionService.logInteraction(
        idClient,
        item.idProduit,
        InteractionType.PURCHASE,
        5,
      );
    }

    try {
      if (panier.idCaddie) {
        // Smart cart/walkout scenario
        console.log(
          `[CHECKOUT] Emitting to caddie room: walkout:${panier.idCaddie}`,
        );
        this.walkoutGateway.emitWalkoutSuccess(panier.idCaddie, {
          message: 'Checkout completed',
          data: {
            idPanier,
            idRecu: finalized.recuId,
            total: finalPrice,
            source:
              user.role === RoleUtilisateur.CLIENT
                ? 'CLIENT_CHECKOUT'
                : 'CASHIER_CHECKOUT',
            checkedOutBy: user.idUtilisateur,
            checkedOutRole: user.role,
          },
        });
      } else {
        // Regular client checkout without smart caddie
        console.log(
          `[CHECKOUT] Emitting to checkout room: checkout:${idPanier}`,
        );
        this.walkoutGateway.emitCheckoutSuccess(idPanier, {
          message: 'Checkout completed',
          data: {
            idPanier,
            idRecu: finalized.recuId,
            total: finalPrice,
            source: 'CLIENT_CHECKOUT',
            checkedOutBy: user.idUtilisateur,
            checkedOutRole: user.role,
          },
        });
      }
    } catch (socketError) {
      // Log but don't fail checkout if socket fails
      console.error('[CHECKOUT] Socket emission failed:', socketError);
    }

    try {
      await this.recommandationsService.getClientRecommendations(
        userId,
        idClient,
        {
          basket_ids: [],
          k: 7,
        },
      );
    } catch (error) {
      console.error('Failed to refresh profile recommendations:', error);
    }

    const receipt = await this.prisma.recu.findUnique({
      where: { idRecu: finalized.recuId },
    });

    return {
      success: true,
      status: 'CHECKED_OUT',
      panierId: idPanier,
      idRecu: finalized.recuId,
      numRecu: receipt?.numRecu,
      prix_total: receipt?.prix_total,
      dateR: receipt?.dateR,
      methodeDePaiement: 'WALLET',
      subtotal,
      discountApplied: Math.floor(discountApplied),
      finalPrice: Math.floor(finalPrice),
      pointsDeducted,
      pointsEarned,
      checkedOutBy: user.idUtilisateur,
      checkedOutRole: user.role,
    };
  }

  async getValidationPreview(userId: string, idPanier: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: true,
        employe: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isClient = user.role === RoleUtilisateur.CLIENT && !!user.client;

    const isEmployee = user.role === RoleUtilisateur.EMPLOYE && !!user.employe;

    if (!isClient && !isEmployee) {
      throw new ForbiddenException(
        'Only clients or employees can access panier validation',
      );
    }

    const panier = await this.prisma.panier.findUnique({
      where: { idPanier },
      include: {
        client: {
          include: {
            utilisateur: true,
          },
        },
        produitPaniers: {
          include: {
            produit: true,
          },
        },
        offrePaniers: {
          include: {
            offre: true,
          },
        },
      },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    if (panier.status !== 'ACTIVE') {
      throw new BadRequestException('Panier is not active');
    }

    const productItems = panier.produitPaniers.map((item) => ({
      type: 'PRODUIT',
      idProduit: item.idProduit,
      nomProduit: item.produit.nomProduit,
      image: item.produit.imageP,
      qte: item.qte,
      prixUnitaire: item.prixUnitaire,
      total: item.qte * item.prixUnitaire,
    }));

    const offerItems = panier.offrePaniers.map((item) => ({
      type: 'OFFRE',
      idOffre: item.idOffre,
      titre: item.offre.titreOffre,
      image: item.offre.offreImg,
      qte: item.qteOffre,
      total: item.prixTotalOffre,
    }));

    const subtotal = [...productItems, ...offerItems].reduce(
      (sum, item) => sum + item.total,
      0,
    );

    return {
      panierId: panier.idPanier,
      status: panier.status,

      client: {
        idClient: panier.client.idClient,
        nom: panier.client.utilisateur.nom,
        prenom: panier.client.utilisateur.prenom,
        email: panier.client.utilisateur.email,
      },

      items: [...productItems, ...offerItems],

      subtotal,
      finalPrice: panier.finalPrice ?? subtotal,
      discountApplied: subtotal - (panier.finalPrice ?? subtotal),

      pointsUsed: panier.pointsUsedForDiscount ?? 0,

      createdAt: panier.dateCreation,
    };
  }

  async getRecuByPanier(userId: string, idPanier: string) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');

    const link = await this.prisma.recuPanier.findUnique({
      where: { idPanier },
    });
    if (!link) throw new NotFoundException('No recu for this panier');

    const recu = await this.prisma.recu.findUnique({
      where: { idRecu: link.idRecu },
    });
    if (!recu) throw new NotFoundException('Recu not found');

    return toRecuResponse(recu);
  }

  async generateQrToken(
    userId: string,
    idPanier: string,
  ): Promise<{ token: string }> {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');

    const token = this.jwtService.sign(
      { panierId: idPanier, idClient },
      { secret: process.env.JWT_SECRET || 'jwtSecretKeyyy', expiresIn: '15m' },
    );

    return { token };
  }

  async claimPanier(token: string) {
    let payload: { panierId: string; idClient: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET || 'jwtSecretKeyyy',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired QR token');
    }

    const items = await this.prisma.produitPanier.findMany({
      where: { idPanier: payload.panierId },
      include: { produit: true },
    });

    return {
      panierId: payload.panierId,
      items: items.map(toProduitPanierResponse),
    };
  }

  async addOffreToPanier(
    userId: string,
    idPanier: string,
    dto: { idOffre: string; qteOffre: number },
  ) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });
    if (!panier) throw new NotFoundException('Panier not found');
    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }
    const offre = await this.prisma.offre.findUnique({
      where: { idOffre: dto.idOffre },
    });
    if (!offre) throw new NotFoundException('Offre not found');

    const prixTotal = (offre.prixPromo ?? 0) * dto.qteOffre;

    const existing = await this.prisma.offrePanier.findUnique({
      where: {
        idOffre_idPanier: {
          idOffre: dto.idOffre,
          idPanier,
        },
      },
    });

    if (existing) {
      await this.prisma.offrePanier.update({
        where: {
          idOffre_idPanier: {
            idOffre: dto.idOffre,
            idPanier,
          },
        },
        data: {
          qteOffre: existing.qteOffre + dto.qteOffre,
          prixTotalOffre: existing.prixTotalOffre + prixTotal,
        },
      });
    } else {
      await this.prisma.offrePanier.create({
        data: {
          idOffre: dto.idOffre,
          idPanier,
          qteOffre: dto.qteOffre,
          prixTotalOffre: prixTotal,
        },
      });
    }

    return this.recomputePanierTotals(idPanier);
  }

  async updateOffreInPanier(
    userId: string,
    idPanier: string,
    idOffre: string,
    qte: number,
  ) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
    });

    if (!panier) throw new NotFoundException('Panier not found');

    if (panier.status === 'CHECKED_OUT') {
      throw new BadRequestException('Panier already checked out');
    }

    const item = await this.prisma.offrePanier.findUnique({
      where: {
        idOffre_idPanier: { idOffre, idPanier },
      },
    });

    if (!item) throw new NotFoundException('Offre not found in panier');

    const offre = await this.prisma.offre.findUnique({
      where: { idOffre },
    });

    if (!offre) throw new NotFoundException('Offre not found');

    if (qte <= 0) {
      await this.prisma.offrePanier.delete({
        where: {
          idOffre_idPanier: { idOffre, idPanier },
        },
      });
    } else {
      const prixTotal = (offre.prixPromo ?? 0) * qte;

      await this.prisma.offrePanier.update({
        where: {
          idOffre_idPanier: { idOffre, idPanier },
        },
        data: {
          qteOffre: qte,
          prixTotalOffre: prixTotal,
        },
      });
    }

    return this.recomputePanierTotals(idPanier);
  }
}
