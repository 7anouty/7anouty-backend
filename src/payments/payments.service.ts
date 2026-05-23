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
import { FideliteService } from '../fidelite/fidelite.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly prisma = prisma;
  private readonly chargily?: ChargilyClient;

  constructor(
    private readonly config: ConfigService,
    private readonly fideliteService: FideliteService,
  ) {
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

    const rawTotal = panier.finalPrice ?? panier.poidsTotale;
    if (!panier.finalPrice && panier.discountAppliedPercent) {
      throw new BadRequestException(
        'Panier discount not computed properly before payment',
      );
    }

    const amount = Math.floor(rawTotal);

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
            montant: amount,
            statut: StatutOrder.EN_ATTENTE_PAIEMENT,
          },
        })
      : await this.prisma.order.create({
          data: {
            idClient,
            idPanier: dto.idPanier,
            montant: amount,
          },
        });

    const apiUrl = this.getRequiredUrl('API_URL');
    const webhookUrl = this.getRequiredUrl('CHARGILY_WEBHOOK_URL');

    try {
      const checkout = await this.getChargilyClient().createCheckout({
        amount: amount,
        currency: 'dzd',
        success_url: `${apiUrl}/payments/return/success?checkout_id={CHECKOUT_ID}&order_id=${encodeURIComponent(order.idOrder)}`,
        failure_url: `${apiUrl}/payments/return/failure?checkout_id={CHECKOUT_ID}&order_id=${encodeURIComponent(order.idOrder)}`,
        webhook_endpoint: webhookUrl,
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
        montant: amount,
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
    const txResult = await this.prisma.$transaction(async (tx) => {
      const panier = await tx.panier.findFirst({
        where: {
          idCaddie,
          recuPaniers: null,
          status: 'ACTIVE',
        },
        orderBy: {
          dateCreation: 'desc',
        },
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

      const subtotal = this.computePanierTotal(panier.produitPaniers);
      const total = panier.finalPrice ?? subtotal;

      if (!panier.finalPrice && panier.discountAppliedPercent) {
        throw new BadRequestException(
          'Discount was applied but final price is missing',
        );
      }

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
      });
      await tx.panier.update({
        where: { idPanier: panier.idPanier },
        data: {
          status: 'CHECKED_OUT',
          idCaddie: null,
        },
      });
      return {
        panierId: panier.idPanier,
        clientId: panier.idClient,
        total,
        finalized,
        updatedClient,
        pointsUsed: panier.pointsUsedForDiscount ?? 0,
        discountApplied: panier.discountAppliedPercent ?? 0,
      };
    });

    const pointsEarned = Math.max(0, Math.floor(txResult.total));

    if (pointsEarned > 0) {
      await this.fideliteService.awardPointsForCheckout(
        txResult.clientId,
        txResult.total,
        txResult.panierId,
      );
    }

    return {
      success: true,
      message: 'Walkout payment processed',
      data: {
        orderId: txResult.finalized.order.idOrder,
        idPanier: txResult.panierId,
        idRecu: txResult.finalized.recuId,
        numRecu: txResult.finalized.numRecu,
        total: txResult.finalized.order.montant,
        remainingSolde: txResult.updatedClient.solde,
        recuUrl: `/recus/panier/${txResult.panierId}`,
        recuEmailUrl: `/recus/panier/${txResult.panierId}/email`,
        pointsEarned,
        pointsUsed: txResult.pointsUsed,
        discountApplied: txResult.discountApplied,
      },
    };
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
    const walletType = data?.metadata?.type;

    if (!orderId) {
      this.logger.error('Webhook paid: no order_id in metadata');
      return;
    }

    const order = await this.prisma.order.findUnique({
      where: { idOrder: orderId },
    });

    if (!order) {
      this.logger.error(`Webhook paid: order ${orderId} not found`);
      return;
    }

    // Handle wallet topup
    if (walletType === 'wallet_topup') {
      const clientId = data?.metadata?.client_id;
      const amount = data?.metadata?.amount;

      if (clientId && amount) {
        try {
          await this.prisma.client.update({
            where: { idClient: clientId },
            data: {
              solde: { increment: amount },
            },
          });
          this.logger.log(
            `✅ Wallet topup processed: +${amount} DA for client ${clientId}`,
          );
        } catch (error) {
          this.logger.error(`Failed to update wallet for topup: ${error}`);
        }
      }
    }

    // Mark order as paid
    await this.markOrderStatusFromWebhook(
      data,
      StatutOrder.PAYE,
      'checkout.paid',
    );

    // Finalize the paid order (create receipt, etc)
    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        return this.finalizePaidOrder(tx, orderId, {
          idTransaction: this.buildTransactionRef('CHARGILY', orderId),
          chargilyPaymentId: data?.id,
          clearCheckoutFields: true,
        });
      });

      // Award points for regular checkout (not wallet topup)
      if (!walletType || walletType !== 'wallet_topup') {
        const order = await this.prisma.order.findUnique({
          where: { idOrder: orderId },
        });

        if (order) {
          const pointsEarned = Math.max(0, Math.floor(order.montant));
          if (pointsEarned > 0) {
            await this.fideliteService.awardPointsForCheckout(
              order.idClient,
              order.montant,
              order.idPanier,
            );
          }
        }
      }

      this.logger.log(
        `✅ Order ${orderId} finalized. Receipt: ${txResult.numRecu}`,
      );
    } catch (error) {
      this.logger.error(`Failed to finalize order ${orderId}: ${error}`);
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

  private computePanierTotal(
    items: Array<{ qte: number; prixUnitaire: number }>,
  ) {
    const total = items.reduce(
      (sum, item) => sum + item.qte * item.prixUnitaire,
      0,
    );

    if (!Number.isFinite(total) || total <= 0) {
      throw new BadRequestException('Invalid panier total');
    }

    return total;
  }

  async upsertPendingOrder(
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

  async finalizePaidOrder(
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
    const panier = order.panier;
    const finalPrice = panier.finalPrice ?? panier.poidsTotale;

    const existingLink = await tx.recuPanier.findUnique({
      where: { idPanier: order.idPanier },
    });

    if (order.statut === StatutOrder.PAYE && existingLink) {
      return { order, recuId: existingLink.idRecu, numRecu: '' };
    }

    const paidOrder = await tx.order.update({
      where: { idOrder: orderId },
      data: {
        statut: StatutOrder.PAYE,
        paidAt: new Date(),
        chargilyPaymentId:
          payment.chargilyPaymentId ?? order.chargilyPaymentId ?? null,
        ...(payment.clearCheckoutFields
          ? {
              chargilyCheckoutId: null,
              chargilyCheckoutUrl: null,
            }
          : {}),
      },
    });

    let recuId: string;
    let numRecu: string;
    if (existingLink) {
      recuId = existingLink.idRecu;
      const existingRecu = await tx.recu.findUnique({
        where: { idRecu: existingLink.idRecu },
      });
      numRecu = existingRecu?.numRecu ?? '';
    } else {
      const now = new Date();
      const recu = await tx.recu.create({
        data: {
          numRecu: this.buildReceiptNumber(),
          idTransaction: payment.idTransaction,
          dateR: now,
          heureR: now,
          prix_total: finalPrice,
        },
      });

      await tx.recuPanier.create({
        data: {
          idRecu: recu.idRecu,
          idPanier: order.idPanier,
        },
      });

      recuId = recu.idRecu;
      numRecu = recu.numRecu;
    }

    await Promise.all(
      order.panier.produitPaniers.map((item) =>
        tx.produit.update({
          where: { idProduit: item.idProduit },
          data: {
            quantite: { decrement: item.qte },
          },
        }),
      ),
    );
    await tx.panier.update({
      where: { idPanier: order.idPanier },
      data: {
        status: 'CHECKED_OUT',
        idCaddie: null,
      },
    });

    if (panier.idCaddie) {
      await tx.clientCaddie.deleteMany({
        where: {
          OR: [{ idClient: panier.idClient }, { idCaddie: panier.idCaddie }],
        },
      });
    }

    return {
      order: paidOrder,
      recuId,
      numRecu,
    };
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

  async createWalletTopUpCheckout(userId: string, amount: number) {
    console.log('💳 Wallet topup started');
    console.log('  userId:', userId);
    console.log('  amount:', amount, 'type:', typeof amount);

    try {
      console.log('1️⃣ Checking authentication...');
      const idClient = await this.ensureClient(userId);
      console.log('✅ Client found:', idClient);

      console.log('2️⃣ Validating amount...');
      if (amount <= 0) {
        throw new BadRequestException('Invalid amount');
      }
      console.log('✅ Amount valid:', amount);

      console.log('3️⃣ Getting environment URLs...');
      const apiUrl = this.getRequiredUrl('API_URL');
      console.log('✅ API_URL:', apiUrl);

      const webhookUrl = this.getRequiredUrl('CHARGILY_WEBHOOK_URL');
      console.log('✅ CHARGILY_WEBHOOK_URL:', webhookUrl);

      console.log('4️⃣ Getting Chargily client...');
      const chargilyClient = this.getChargilyClient();
      console.log('✅ Chargily client ready');

      console.log('5️⃣ Building payload...');
      const payload = {
        amount,
        currency: 'dzd',
        success_url: `${apiUrl}/payments/return/success?checkout_id={CHECKOUT_ID}`,
        failure_url: `${apiUrl}/payments/return/failure?checkout_id={CHECKOUT_ID}`,
        webhook_endpoint: webhookUrl,
        description: `Wallet top-up - ${amount} DA`,
        locale: 'ar' as const,
        metadata: {
          type: 'wallet_topup',
          client_id: idClient,
          amount,
        },
      };
      console.log('✅ Payload built:', JSON.stringify(payload, null, 2));

      console.log('6️⃣ Calling Chargily API...');
      const checkout = await chargilyClient.createCheckout(payload);
      console.log('✅ Chargily checkout created:', checkout.id);

      return {
        checkoutUrl: checkout.checkout_url,
        checkoutId: checkout.id,
        montant: amount,
      };
    } catch (error: any) {
      console.error('❌ WALLET TOPUP ERROR:');
      console.error('  Message:', error.message);
      console.error('  Status:', error.status);
      console.error('  Code:', error.code);
      console.error('  Stack:', error.stack);
      console.error('  Full error:', JSON.stringify(error, null, 2));

      throw new BadRequestException(`Wallet topup failed: ${error.message}`);
    }
  }
}
