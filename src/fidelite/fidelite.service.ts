import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '../prisma.client';
import {
  CouponStatus,
  PointsTransactionType,
  RoleUtilisateur,
} from '@prisma/client';
import { CreateRewardDto } from './dto/create-reward.dto';
import { UpdateRewardDto } from './dto/update-reward.dto';
import { toRewardResponse } from './mappers/reward.mapper';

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
    if (points >= 50000) return 0.3;
    if (points >= 40000) return 0.2;
    if (points >= 20000) return 0.1;
    if (points >= 10000) return 0.05;
    return 0;
  }

  private normalizePointsToTier(points: number): number {
    if (points >= 50000) return 50000;
    if (points >= 40000) return 40000;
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

    const rewards = await this.prisma.fideliteReward.findMany({
      where: { isActive: true },
      orderBy: { pointsCost: 'asc' },
    });

    const next = rewards.find((r) => r.pointsCost > client.points) ?? null;

    return {
      points: client.points,
      pointsToNext: next ? next.pointsCost - client.points : 0,
      nextReward: next ? toRewardResponse(next) : null,
      rewards: rewards.map((r) => ({
        ...toRewardResponse(r),
        canRedeem: client.points >= r.pointsCost,
      })),
    };
  }

  async listRewardsForClient(userId: string) {
    const idClient = await this.ensureClient(userId);
    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });
    if (!client) throw new NotFoundException('Client not found');

    const rewards = await this.prisma.fideliteReward.findMany({
      where: { isActive: true },
      orderBy: { pointsCost: 'asc' },
    });

    return rewards.map((r) => ({
      ...toRewardResponse(r),
      canRedeem: client.points >= r.pointsCost,
    }));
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
    const earned = Math.max(0, Math.floor(total * this.pointsRate()));
    if (earned === 0) return { earned: 0 };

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

    return { earned };
  }

  async createReward(dto: CreateRewardDto) {
    return this.prisma.fideliteReward.create({
      data: {
        titre: dto.titre,
        description: dto.description ?? null,
        pointsCost: dto.pointsCost,
        discountPercent: dto.discountPercent,
        isActive: dto.isActive ?? true,
        validFrom: dto.validFrom ? new Date(dto.validFrom) : null,
        validTo: dto.validTo ? new Date(dto.validTo) : null,
        expiresInDays: dto.expiresInDays ?? null,
      },
    });
  }

  async updateReward(idReward: string, dto: UpdateRewardDto) {
    return this.prisma.fideliteReward.update({
      where: { idReward },
      data: {
        titre: dto.titre ?? undefined,
        description: dto.description ?? undefined,
        pointsCost: dto.pointsCost ?? undefined,
        discountPercent: dto.discountPercent ?? undefined,
        isActive: dto.isActive ?? undefined,
        validFrom: dto.validFrom ? new Date(dto.validFrom) : undefined,
        validTo: dto.validTo ? new Date(dto.validTo) : undefined,
        expiresInDays: dto.expiresInDays ?? undefined,
      },
    });
  }

  async deleteReward(idReward: string) {
    return this.prisma.fideliteReward.delete({ where: { idReward } });
  }

  async listRewardsAdmin() {
    const rewards = await this.prisma.fideliteReward.findMany({
      orderBy: { pointsCost: 'asc' },
    });
    return rewards.map(toRewardResponse);
  }

  async getDiscountPreview(userId: string) {
    const idClient = await this.ensureClient(userId);

    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });

    if (!client) throw new NotFoundException('Client not found');

    const discount = this.getDiscountFromPoints(client.points);

    return {
      points: client.points,
      discountPercent: discount * 100,
      tier: this.normalizePointsToTier(client.points),
    };
  }
}
