import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChargilyClient } from '@chargily/chargily-pay';
import { Prisma, RoleUtilisateur, StatutOrder } from '@prisma/client';
import * as crypto from 'crypto';
import { prisma } from '../prisma.client';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { toOrderResponse } from './mappers/order.mapper';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly prisma = prisma;
  private readonly chargily?: ChargilyClient;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('CHARGILY_SECRET_KEY');

    if (apiKey) {
      this.chargily = new ChargilyClient({
        api_key: apiKey,
        mode: (this.config.get<string>('CHARGILY_MODE') ?? 'test') as
          | 'test'
          | 'live',
      });
    } else {
      this.logger.warn(
        'CHARGILY_SECRET_KEY is not set. Chargily checkout is disabled, walkout wallet payment remains available.',
      );
    }
  }

  async createCheckout(userId: string, dto: CreateCheckoutDto) {
    const idClient = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: { idPanier: dto.idPanier, idClient },
      include: {
        produitPaniers: {
          include: { produit: true },
        },
      },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    if (panier.produitPaniers.length === 0) {
      throw new BadRequestException('Panier is empty');
    }

    const existingRecuLink = await this.prisma.recuPanier.findUnique({
      where: { idPanier: dto.idPanier },
    });

    if (existingRecuLink) {
      throw new BadRequestException('Panier already paid');
    }

    const rawTotal = this.computePanierTotal(panier.produitPaniers);

    if (!Number.isInteger(rawTotal)) {
      throw new BadRequestException(
        'Chargily requires an integer DZD amount. Normalize panier totals before checkout.',
      );
    }

    const existingOrder = await this.prisma.order.findUnique({
      where: { idPanier: dto.idPanier },
    });

    if (existingOrder?.statut === StatutOrder.PAYE) {
      throw new BadRequestException('Panier already paid');
    }

    const order = existingOrder
      ? await this.prisma.order.update({
          where: { idOrder: existingOrder.idOrder },
          data: {
            montant: rawTotal,
            statut: StatutOrder.EN_ATTENTE_PAIEMENT,
          },
        })
      : await this.prisma.order.create({
          data: {
            idClient,
            idPanier: dto.idPanier,
            montant: rawTotal,
          },
        });

    const apiUrl = this.getRequiredUrl('API_URL');

    try {
      const checkout = await this.getChargilyClient().createCheckout({
        amount: rawTotal,
        currency: 'dzd',
        success_url: `${apiUrl}/payments/return/success?order_id=${order.idOrder}`,
        failure_url: `${apiUrl}/payments/return/failure?order_id=${order.idOrder}`,
        webhook_endpoint: `${apiUrl}/payments/webhook`,
        description: dto.description ?? `Commande 7anouty #${order.idOrder}`,
        locale: 'ar',
        metadata: {
          order_id: order.idOrder,
          panier_id: dto.idPanier,
          client_id: idClient,
        },
      });

      await this.prisma.order.update({
        where: { idOrder: order.idOrder },
        data: {
          chargilyCheckoutId: checkout.id,
          chargilyCheckoutUrl: checkout.checkout_url,
        },
      });

      return {
        orderId: order.idOrder,
        checkoutUrl: checkout.checkout_url,
        checkoutId: checkout.id,
        montant: rawTotal,
        message: 'Open checkoutUrl in your browser to complete payment',
      };
    } catch (error: any) {
      this.logger.error(
        `Chargily checkout creation failed: ${error?.message ?? error}`,
      );
      throw new BadRequestException(
        'Failed to create Chargily checkout session',
      );
    }
  }

  async processWalkoutWithWallet(idCaddie: string) {
    return this.prisma.$transaction(async (tx) => {
      const panier = await tx.panier.findFirst({
        where: { idCaddie },
        include: {
          client: true,
          produitPaniers: {
            include: { produit: true },
          },
        },
      });

      if (!panier) {
        throw new NotFoundException('No active cart found for this caddie');
      }

      if (panier.produitPaniers.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      const existingRecuLink = await tx.recuPanier.findUnique({
        where: { idPanier: panier.idPanier },
      });

      if (existingRecuLink) {
        throw new BadRequestException('Panier already paid');
      }

      const total = this.computePanierTotal(panier.produitPaniers);

      if (panier.client.solde < total) {
        throw new BadRequestException('Insufficient wallet balance');
      }

      const order = await this.upsertPendingOrder(
        tx,
        panier.idClient,
        panier.idPanier,
        total,
      );

      const updatedClient = await tx.client.update({
        where: { idClient: panier.idClient },
        data: {
          solde: { decrement: total },
        },
        select: { solde: true },
      });

      const finalized = await this.finalizePaidOrder(tx, order.idOrder, {
        idTransaction: this.buildTransactionRef('WALKOUT', order.idOrder),
        clearCheckoutFields: true,
      });

      return {
        success: true,
        message: 'Walkout payment processed',
        data: {
          orderId: finalized.order.idOrder,
          idPanier: panier.idPanier,
          idRecu: finalized.recuId,
          total: finalized.order.montant,
          remainingSolde: updatedClient.solde,
          recuUrl: `/recus/panier/${panier.idPanier}`,
          recuEmailUrl: `/recus/panier/${panier.idPanier}/email`,
        },
      };
    });
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    try {
      const secret = this.config.get<string>('CHARGILY_SECRET_KEY');
      if (!secret) return false;

      const computed = crypto
        .createHmac('sha256', secret)
        .update(rawBody)
        .digest('hex');

      return crypto.timingSafeEqual(
        Buffer.from(computed, 'hex'),
        Buffer.from(signature, 'hex'),
      );
    } catch {
      return false;
    }
  }

  async handleWebhook(event: any) {
    this.logger.log(`Webhook event received: ${event.type}`);

    switch (event.type) {
      case 'checkout.paid':
        await this.handlePaid(event.data);
        break;
      case 'checkout.failed':
        await this.handleFailed(event.data);
        break;
      case 'checkout.canceled':
        await this.handleCanceled(event.data);
        break;
      default:
        this.logger.warn(`Unhandled webhook event type: ${event.type}`);
    }
  }

  private async handlePaid(data: any) {
    const orderId = data?.metadata?.order_id;
    if (!orderId) {
      this.logger.error('Webhook checkout.paid: no order_id in metadata');
      return;
    }

    const externalRef = String(data?.invoice_id ?? data?.id ?? '');

    try {
      await this.prisma.$transaction(async (tx) => {
        await this.finalizePaidOrder(tx, orderId, {
          idTransaction: externalRef || this.buildTransactionRef('CHARGILY', orderId),
          chargilyPaymentId: externalRef || null,
        });
      });

      this.logger.log(`Order ${orderId} fully processed as PAYE`);
    } catch (err: any) {
      this.logger.error(`handlePaid failed for order ${orderId}: ${err.message}`);
    }
  }

  private async handleFailed(data: any) {
    await this.markOrderStatusFromWebhook(
      data,
      StatutOrder.ECHEC_PAIEMENT,
      'checkout.failed',
    );
  }

  private async handleCanceled(data: any) {
    await this.markOrderStatusFromWebhook(
      data,
      StatutOrder.ANNULE,
      'checkout.canceled',
    );
  }

  private async markOrderStatusFromWebhook(
    data: any,
    status: StatutOrder,
    eventType: string,
  ) {
    const orderId = data?.metadata?.order_id;

    if (!orderId) {
      this.logger.error(`Webhook ${eventType}: no order_id in metadata`);
      return;
    }

    try {
      const order = await this.prisma.order.findUnique({
        where: { idOrder: orderId },
      });

      if (!order) {
        this.logger.error(`Webhook ${eventType}: order ${orderId} not found`);
        return;
      }

      if (order.statut === StatutOrder.PAYE) {
        this.logger.warn(
          `Webhook ${eventType}: order ${orderId} already paid, skipping status change`,
        );
        return;
      }

      await this.prisma.order.update({
        where: { idOrder: orderId },
        data: { statut: status },
      });
    } catch (err: any) {
      this.logger.error(
        `markOrderStatusFromWebhook failed for order ${orderId}: ${err.message}`,
      );
    }
  }

  async findAll(userId: string) {
    const idClient = await this.ensureClient(userId);
    const orders = await this.prisma.order.findMany({
      where: { idClient },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map(toOrderResponse);
  }

  async findOne(userId: string, idOrder: string) {
    const idClient = await this.ensureClient(userId);
    const order = await this.prisma.order.findFirst({
      where: { idOrder, idClient },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return toOrderResponse(order);
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access payments');
    }

    return user.client.idClient;
  }

  private computePanierTotal(items: Array<{ qte: number; prixUnitaire: number }>) {
    const total = items.reduce(
      (sum, item) => sum + item.qte * item.prixUnitaire,
      0,
    );

    if (!Number.isFinite(total) || total <= 0) {
      throw new BadRequestException('Invalid panier total');
    }

    return total;
  }

  private async upsertPendingOrder(
    tx: Prisma.TransactionClient,
    idClient: string,
    idPanier: string,
    montant: number,
  ) {
    const existingOrder = await tx.order.findUnique({
      where: { idPanier },
    });

    if (existingOrder?.statut === StatutOrder.PAYE) {
      throw new BadRequestException('Panier already paid');
    }

    if (existingOrder) {
      return tx.order.update({
        where: { idOrder: existingOrder.idOrder },
        data: {
          montant,
          statut: StatutOrder.EN_ATTENTE_PAIEMENT,
        },
      });
    }

    return tx.order.create({
      data: {
        idClient,
        idPanier,
        montant,
      },
    });
  }

  private async finalizePaidOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
    payment: {
      idTransaction: string;
      chargilyPaymentId?: string | null;
      clearCheckoutFields?: boolean;
    },
  ) {
    const order = await tx.order.findUnique({
      where: { idOrder: orderId },
      include: {
        panier: {
          include: {
            produitPaniers: {
              include: { produit: true },
            },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const existingLink = await tx.recuPanier.findUnique({
      where: { idPanier: order.idPanier },
    });

    if (order.statut === StatutOrder.PAYE && existingLink) {
      return { order, recuId: existingLink.idRecu };
    }

    const paidOrder = await tx.order.update({
      where: { idOrder: orderId },
      data: {
        statut: StatutOrder.PAYE,
        paidAt: new Date(),
        chargilyPaymentId: payment.chargilyPaymentId ?? order.chargilyPaymentId ?? null,
        ...(payment.clearCheckoutFields
          ? {
              chargilyCheckoutId: null,
              chargilyCheckoutUrl: null,
            }
          : {}),
      },
    });

    let recuId: string;

    if (existingLink) {
      recuId = existingLink.idRecu;
    } else {
      const now = new Date();
      const recu = await tx.recu.create({
        data: {
          numRecu: this.buildReceiptNumber(),
          idTransaction: payment.idTransaction,
          dateR: now,
          heureR: now,
          prix_total: order.montant,
        },
      });

      await tx.recuPanier.create({
        data: {
          idRecu: recu.idRecu,
          idPanier: order.idPanier,
        },
      });

      recuId = recu.idRecu;
    }

    for (const item of order.panier.produitPaniers) {
      await tx.produit.update({
        where: { idProduit: item.idProduit },
        data: {
          quantite: { decrement: item.qte },
        },
      });
    }

    return { order: paidOrder, recuId };
  }

  private buildReceiptNumber() {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(1000 + Math.random() * 9000);
    return `REC-${dateStr}-${random}`;
  }

  private buildTransactionRef(prefix: string, orderId: string) {
    const stamp = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[-:T]/g, '')
      .replace('Z', '');

    return `${prefix}-${stamp}-${orderId}`;
  }

  private getRequiredUrl(envName: string): string {
    const value = this.config.get<string>(envName);
    if (!value) {
      throw new Error(`${envName} is not set`);
    }
    return value.replace(/\/$/, '');
  }

  private getChargilyClient() {
    if (!this.chargily) {
      throw new BadRequestException('Chargily is not configured');
    }
    return this.chargily;
  }
}
