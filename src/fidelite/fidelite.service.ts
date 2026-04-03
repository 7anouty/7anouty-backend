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
import { toCouponResponse } from './mappers/coupon.mapper';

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

  private pointsRate(): number {
    const rate = Number(process.env.POINTS_PER_DA ?? '0.1'); // 0.1 => 1 pt / 10 DA
    return Number.isFinite(rate) ? rate : 0.1;
  }

  private async generateUniqueCode(): Promise<string> {
    const part = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    for (let i = 0; i < 5; i += 1) {
      const code = `${part()}-${part()}-${part()}`;
      const exists = await this.prisma.clientCoupon.findUnique({
        where: { code },
      });
      if (!exists) return code;
    }
    throw new Error('Failed to generate coupon code');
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

  async listCoupons(userId: string, status?: CouponStatus) {
    const idClient = await this.ensureClient(userId);
    const coupons = await this.prisma.clientCoupon.findMany({
      where: { idClient, ...(status ? { status } : {}) },
      include: { reward: true },
      orderBy: { issuedAt: 'desc' },
    });

    return coupons.map(toCouponResponse);
  }

  async listHistory(userId: string) {
    const idClient = await this.ensureClient(userId);
    return this.prisma.pointsTransaction.findMany({
      where: { idClient },
      orderBy: { createdAt: 'desc' },
    });
  }

  async redeemReward(userId: string, idReward: string) {
    const idClient = await this.ensureClient(userId);

    const reward = await this.prisma.fideliteReward.findUnique({
      where: { idReward },
    });
    if (!reward || !reward.isActive)
      throw new NotFoundException('Reward not found');

    const client = await this.prisma.client.findUnique({
      where: { idClient },
      select: { points: true },
    });
    if (!client) throw new NotFoundException('Client not found');

    if (client.points < reward.pointsCost) {
      throw new ForbiddenException('Not enough points');
    }

    const now = new Date();
    const expiresAt = reward.validTo
      ? reward.validTo
      : reward.expiresInDays
        ? new Date(now.getTime() + reward.expiresInDays * 24 * 60 * 60 * 1000)
        : null;

    const code = await this.generateUniqueCode();

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.client.update({
        where: { idClient },
        data: { points: { decrement: reward.pointsCost } },
        select: { points: true },
      });

      const coupon = await tx.clientCoupon.create({
        data: {
          code,
          idClient,
          idReward,
          status: CouponStatus.ACTIVE,
          expiresAt,
        },
        include: { reward: true },
      });

      await tx.pointsTransaction.create({
        data: {
          idClient,
          type: PointsTransactionType.SPEND,
          points: reward.pointsCost,
          balanceAfter: updated.points,
          source: 'reward_redeem',
          refId: coupon.idCoupon,
        },
      });

      return coupon;
    });

    return toCouponResponse(result);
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
}
