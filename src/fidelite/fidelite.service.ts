import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { prisma } from '../prisma.client';
import { PointsTransactionType, RoleUtilisateur } from '@prisma/client';
import { toLoyaltySummaryResponse } from './mappers/loyalty-summary.mapper';
import { toDiscountResultResponse } from './mappers/discount-result.mapper';
import { toPointsEarnedResponse } from './mappers/points-earned.mapper';
import { log } from 'console';

@Injectable()
export class FideliteService {
  private readonly prisma = prisma;

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });
    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access fidelite');
    }
    return user.client.idClient;
  }

  private getDiscountFromPoints(points: number): number {
    if (points >= 60000) return 0.3;
    if (points >= 50000) return 0.25;
    if (points >= 40000) return 0.2;
    if (points >= 30000) return 0.15;
    if (points >= 20000) return 0.1;
    if (points >= 10000) return 0.05;
    return 0;
  }

  private normalizePointsToTier(points: number): number {
    if (points >= 60000) return 60000;
    if (points >= 50000) return 50000;
    if (points >= 40000) return 40000;
    if (points >= 30000) return 30000;
    if (points >= 20000) return 20000;
    if (points >= 10000) return 10000;
    return 0;
  }

  async getMySummary(userId: string) {
    const idClient = await this.ensureClient(userId);
    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });
    if (!client) throw new NotFoundException('Client not found');

    const discountTiers = [
      { pointsRequired: 10000, discountPercent: 5 },
      { pointsRequired: 20000, discountPercent: 10 },
      { pointsRequired: 30000, discountPercent: 15 },
      { pointsRequired: 40000, discountPercent: 20 },
      { pointsRequired: 50000, discountPercent: 25 },
      { pointsRequired: 60000, discountPercent: 30 },
    ];

    const currentDiscount = this.getDiscountFromPoints(client.points) * 100;
    const nextTier = discountTiers.find(
      (t) => t.pointsRequired > client.points,
    );

    const data = {
      totalPoints: client.points,
      currentDiscount: Math.floor(currentDiscount),
      nextTierPoints: nextTier?.pointsRequired ?? null,
      pointsNeeded: nextTier ? nextTier.pointsRequired - client.points : null,
      discountTiers: [
        { points: 10000, discount: 5 },
        { points: 20000, discount: 10 },
        { points: 30000, discount: 15 },
        { points: 40000, discount: 20 },
        { points: 50000, discount: 25 },
        { points: 60000, discount: 30 },
      ],
    };

    return toLoyaltySummaryResponse(data);
  }

  async listHistory(userId: string) {
    const idClient = await this.ensureClient(userId);
    return this.prisma.pointsTransaction.findMany({
      where: { idClient },
      orderBy: { createdAt: 'desc' },
    });
  }

  async awardPointsForCheckout(
    idClient: string,
    total: number,
    refId?: string,
  ) {
    const earned = Math.max(0, Math.floor(total));
    if (earned === 0) return toPointsEarnedResponse(0);

    const updated = await this.prisma.client.update({
      where: { idClient },
      data: { points: { increment: earned } },
      select: { points: true },
    });

    await this.prisma.pointsTransaction.create({
      data: {
        idClient,
        type: PointsTransactionType.EARN,
        points: earned,
        balanceAfter: updated.points,
        source: 'checkout',
        refId,
      },
    });

    return toPointsEarnedResponse(earned);
  }

  async deductPointsForDiscount(
    userId: string,
    points: number,
    refId?: string,
  ) {
    const idClient = await this.ensureClient(userId);
    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });

    if (!client) throw new NotFoundException('Client not found');

    if (client.points < points) {
      throw new BadRequestException('Not enough points');
    }

    const discountPercent = this.getDiscountFromPoints(points) * 100;

    const updated = await this.prisma.client.update({
      where: { idClient },
      data: { points: { decrement: points } },
      select: { points: true },
    });

    await this.prisma.pointsTransaction.create({
      data: {
        idClient,
        type: PointsTransactionType.SPEND,
        points,
        balanceAfter: updated.points,
        source: 'discount',
        refId,
      },
    });

    const data = {
      pointsSpent: points,
      discountPercent: Math.floor(discountPercent),
      remainingPoints: updated.points,
    };

    return toDiscountResultResponse(data);
  }

  async applyDiscount(userId: string, idPanier: string, pointsToUse: number) {
    const idClient = await this.ensureClient(userId); 


    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });

    if (!client) throw new NotFoundException('Client not found');

    if (client.points < pointsToUse) {
      throw new BadRequestException('Not enough points');
    }


    const panier = await this.prisma.panier.findFirst({
      where: { idPanier, idClient },
      include: { produitPaniers: true },
    });

    if (!panier) throw new NotFoundException('Panier not found');


    const subtotal = panier.produitPaniers.reduce(
      (sum, i) => sum + i.qte * i.prixUnitaire,
      0,
    );


    const discountPercent = Math.floor(
      this.getDiscountFromPoints(pointsToUse) * 100,
    );
    const discountAmount = subtotal * (discountPercent / 100);
    const finalPrice = subtotal - discountAmount;

    const updated = await this.prisma.client.update({
      where: { idClient },
      data: { points: { decrement: pointsToUse } },
      select: { points: true },
    });

    await this.prisma.pointsTransaction.create({
      data: {
        idClient,
        type: PointsTransactionType.SPEND,
        points: pointsToUse,
        balanceAfter: updated.points,
        source: 'discount',
        refId: idPanier,
      },
    });

    await this.prisma.panier.update({
      where: { idPanier },
      data: {
        discountAppliedPercent: discountPercent,
        pointsUsedForDiscount: pointsToUse,
        finalPrice: finalPrice,
      },
    });

    const data = {
      pointsSpent: pointsToUse,
      discountPercent: discountPercent,
      remainingPoints: updated.points,
    };

    return toDiscountResultResponse(data);
  }
}
