import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChargilyClient } from '@chargily/chargily-pay';
import {
  MethodeDePaiement,
  RoleUtilisateur,
  StatutOrder,
} from '@prisma/client';
import * as crypto from 'crypto';
import { prisma } from '../prisma.client';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { toOrderResponse } from './mappers/order.mapper';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly prisma = prisma;
  private readonly chargily: ChargilyClient;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('CHARGILY_SECRET_KEY');
    if (!apiKey) {
      throw new Error('CHARGILY_SECRET_KEY is not set');
    }

    this.chargily = new ChargilyClient({
      api_key: apiKey,
      mode: (this.config.get<string>('CHARGILY_MODE') ?? 'test') as
        | 'test'
        | 'live',
    });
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

    const rawTotal = panier.produitPaniers.reduce(
      (sum, item) => sum + item.qte * item.prixUnitaire,
      0,
    );

    if (!Number.isFinite(rawTotal) || rawTotal <= 0) {
      throw new BadRequestException('Invalid panier total');
    }

    if (!Number.isInteger(rawTotal)) {
      throw new BadRequestException(
        'Chargily requires an integer DZD amount. Normalize panier totals before checkout.',
      );
    }

    const total = rawTotal;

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
            montant: total,
            statut: StatutOrder.EN_ATTENTE_PAIEMENT,
          },
        })
      : await this.prisma.order.create({
          data: {
            idClient,
            idPanier: dto.idPanier,
            montant: total,
          },
        });

    const apiUrl = this.getRequiredUrl('APP_URL');

    try {
      const checkout = await this.chargily.createCheckout({
        amount: total,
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

      this.logger.log(
        `Checkout created: ${checkout.id} for order: ${order.idOrder}`,
      );

      return {
        orderId: order.idOrder,
        checkoutUrl: checkout.checkout_url,
        checkoutId: checkout.id,
        montant: total,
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
          this.logger.error(`Webhook: order ${orderId} not found`);
          return;
        }

        if (order.statut === StatutOrder.PAYE) {
          this.logger.warn(
            `Webhook: order ${orderId} already marked as PAYE, skipping`,
          );
          return;
        }

        await tx.order.update({
          where: { idOrder: orderId },
          data: {
            statut: StatutOrder.PAYE,
            paidAt: new Date(),
            chargilyPaymentId: externalRef || null,
          },
        });

        const existingLink = await tx.recuPanier.findUnique({
          where: { idPanier: order.idPanier },
        });

        if (!existingLink) {
          const now = new Date();
          const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
          const random = Math.floor(1000 + Math.random() * 9000);
          const numRecu = `REC-${dateStr}-${random}`;

          const recu = await tx.recu.create({
            data: {
              numRecu,
              idTransaction: externalRef || order.chargilyCheckoutId || order.idOrder,
              dateR: now,
              heureR: now,
              methodeDePaiement: MethodeDePaiement.CARTE_DE_CREDIT,
              prix_total: order.montant,
            },
          });

          await tx.recuPanier.create({
            data: {
              idRecu: recu.idRecu,
              idPanier: order.idPanier,
            },
          });

          this.logger.log(`Recu ${recu.numRecu} created for order ${orderId}`);
        }

        for (const item of order.panier.produitPaniers) {
          await tx.produit.update({
            where: { idProduit: item.idProduit },
            data: {
              quantite: { decrement: item.qte },
            },
          });
        }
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

      this.logger.log(`Order ${orderId} marked as ${status}`);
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

  private getRequiredUrl(envName: string): string {
    const value = this.config.get<string>(envName);
    if (!value) {
      throw new Error(`${envName} is not set`);
    }
    return value.replace(/\/$/, '');
  }
}
