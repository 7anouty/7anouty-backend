import { Injectable, Logger } from '@nestjs/common';
import { InteractionType } from '@prisma/client';
import { prisma } from '../../prisma.client';

@Injectable()
export class InteractionService {
  private readonly prisma = prisma;
  private readonly logger = new Logger(InteractionService.name);

  async logInteraction(
    idClient: string,
    idProduit: string,
    type: InteractionType,
    score: number = this.getDefaultScore(type),
  ): Promise<void> {
    try {
      await this.prisma.interaction.create({
        data: {
          idClient,
          idProduit,
          type,
          score,
        },
      });

      this.logger.debug(
        `Logged ${type} interaction: client=${idClient}, product=${idProduit}, score=${score}`,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to log ${type} interaction: ${detail}`,
      );
    }
  }

  private getDefaultScore(type: InteractionType): number {
    const scores: Record<InteractionType, number> = {
      CART_ADD: 2,
      CART_REMOVE: -1,
      PURCHASE: 5,
      RATING: 3,
    };
    return scores[type] ?? 0;
  }

  async getRecentInteractions(
    idClient: string,
    type: InteractionType,
    daysBack: number = 7,
  ): Promise<string[]> {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - daysBack);

    const interactions = await this.prisma.interaction.findMany({
      where: {
        idClient,
        type,
        createdAt: { gte: daysAgo },
      },
      select: { idProduit: true },
    });

    return [...new Set(interactions.map((i) => i.idProduit))];
  }
}