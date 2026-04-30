import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { prisma } from '../prisma.client';
import { SendChatDto } from './dto/send-chat.dto';
import {
  toChatMessageResponse,
  toChatSessionResponse,
} from './mappers/chat.mapper';

const DARIJA_TO_FR: Record<string, string[]> = {
  حليب: ['lait', 'milk'],
  '7lib': ['lait', 'milk'],
  lben: ['lben', 'lait'],
  لبن: ['lben', 'lait'],
  جبن: ['fromage', 'cheese'],
  fromage: ['fromage'],
  زبدة: ['beurre', 'butter'],
  zebda: ['beurre', 'butter'],
  yaourt: ['yaourt', 'yogurt'],
  يوغرت: ['yaourt', 'yogurt'],
  danone: ['danone'],

  pasta: ['pâtes', 'pasta'],
  باستا: ['pâtes', 'pasta'],
  معكرونة: ['pâtes', 'macaroni'],
  riz: ['riz', 'rice'],
  روز: ['riz', 'rice'],
  couscous: ['couscous'],
  كسكس: ['couscous'],
  semoule: ['semoule'],
  سميد: ['semoule'],

  jus: ['jus', 'juice'],
  عصير: ['jus', 'juice'],
  eau: ['eau', 'water'],
  ما: ['eau', 'water'],
  cola: ['cola', 'coca'],
  coca: ['coca', 'cola'],
  café: ['café', 'coffee'],
  قهوة: ['café', 'coffee'],
  thé: ['thé', 'tea'],
  أتاي: ['thé', 'tea'],

  tomate: ['tomate', 'tomato'],
  طماطم: ['tomate'],
  pomme: ['pomme', 'apple'],
  تفاح: ['pomme', 'apple'],
  banane: ['banane', 'banana'],
  موز: ['banane', 'banana'],
  poulet: ['poulet', 'chicken'],
  دجاج: ['poulet', 'chicken'],
  viande: ['viande', 'meat'],
  لحم: ['viande', 'meat'],

  promo: ['promo', 'promotion', 'offre'],
  عرض: ['promo', 'promotion', 'offre'],
  عروض: ['promo', 'promotion', 'offre'],
  solde: ['solde', 'promo'],
  sucre: ['sucre', 'sugar'],
  سكر: ['sucre', 'sugar'],
  farine: ['farine', 'flour'],
  دقيق: ['farine', 'flour'],
  huile: ['huile', 'oil'],
  زيت: ['huile', 'oil'],
  sel: ['sel', 'salt'],
  ملح: ['sel', 'salt'],
};

const WANTS_ALL_TRIGGERS = [
  'all products',
  'tous les produits',
  'produits disponibles',
  'كل المنتجات',
  'جميع المنتجات',
  'كل شي',
  'show products',
  'liste des produits',
  'ki3 les produits',
  'ki3 lmountajat',
];

@Injectable()
export class ChatService {
  private readonly prisma = prisma;

  private async ensureUser(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
    });
    if (!user) throw new ForbiddenException('User not found');
  }

  private async getSessionForUser(userId: string, sessionId: string) {
    const session = await this.prisma.chatSession.findFirst({
      where: { idSession: sessionId, idUtilisateur: userId },
    });
    if (!session) throw new NotFoundException('Session not found');
    return session;
  }

  private loadSystemPrompt(): string {
    const file = process.env.CHATBOT_SYSTEM_PROMPT_FILE;
    if (file) {
      const p = join(process.cwd(), file);
      return readFileSync(p, 'utf8');
    }
    return (process.env.CHATBOT_SYSTEM_PROMPT ?? '').replace(/\\n/g, '\n');
  }

  private translateKeywords(message: string): string[] {
    const translated = new Set<string>();

    for (const [darijaKey, frTerms] of Object.entries(DARIJA_TO_FR)) {
      if (message.toLowerCase().includes(darijaKey.toLowerCase())) {
        frTerms.forEach((t) => translated.add(t));
        translated.add(darijaKey);
      }
    }

    const latinWords = message
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => /^[a-z0-9]{3,}$/.test(w))
      .slice(0, 6);

    latinWords.forEach((w) => translated.add(w));

    return [...translated].slice(0, 10);
  }

  async send(userId: string, dto: SendChatDto) {
    await this.ensureUser(userId);

    let sessionId = dto.sessionId;

    if (!sessionId) {
      const title = dto.message.slice(0, 40);
      const session = await this.prisma.chatSession.create({
        data: { idUtilisateur: userId, title },
      });
      sessionId = session.idSession;
    } else {
      await this.getSessionForUser(userId, sessionId);
    }

    await this.prisma.chatMessage.create({
      data: { idSession: sessionId, role: 'user', content: dto.message },
    });

    const history = await this.prisma.chatMessage.findMany({
      where: { idSession: sessionId },
      orderBy: { createdAt: 'asc' },
      take: 4,
    });

    const systemPrompt = this.loadSystemPrompt();
    const recentConversation = history
      .slice(-4)
      .map((m) => `${m.role}: ${m.content}`)
      .join('\n');

    const context = await this.buildContext(
      userId,
      `${recentConversation}\nuser: ${dto.message}`,
    );

    const runtimeGuard = `
Use the provided store context when available.
If a product is listed in context, use its real price and stock.
If it is not listed, say it is not currently available.
Do not invent products, prices, or stock.
Keep the answer short.
Reply in the same language as the user.
`;

    const contextBlock = context
      ? `IMPORTANT CONTEXT — USE THIS DATA TO ANSWER:\n\n${context}\n\nRULES: Use ONLY this data. If a product is not listed here, say it is not available. NEVER invent prices or stock.`
      : `IMPORTANT: No product context available for this query.`;

    const systemContent = [systemPrompt, runtimeGuard, contextBlock].join(
      '\n\n---\n\n',
    );

    const messages = [
      { role: 'system', content: systemContent },
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ];

    const body = {
      model: process.env.CHATBOT_MODEL ?? 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.4,
      max_tokens: 120,
      top_p: 0.9,
    };

    const chatUrl = process.env.CHATBOT_URL;
    if (!chatUrl) {
      throw new Error('CHATBOT_URL is not set');
    }

    console.log('🧠 CONTEXT SENT TO BOT:\n', context || '(empty)');
    console.log('📦 KEYWORDS EXTRACTED:', this.translateKeywords(dto.message));

    const res = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Chatbot error: ${res.status} ${err}`);
    }

    const data = await res.json();

    const reply =
      data?.choices?.[0]?.message?.content ??
      data?.[0]?.generated_text ??
      data?.generated_text ??
      '...';

    await this.prisma.chatMessage.create({
      data: { idSession: sessionId, role: 'assistant', content: reply },
    });

    await this.prisma.chatSession.update({
      where: { idSession: sessionId },
      data: { updatedAt: new Date() },
    });

    return { reply, sessionId };
  }

  async listSessions(userId: string) {
    await this.ensureUser(userId);
    const sessions = await this.prisma.chatSession.findMany({
      where: { idUtilisateur: userId },
      orderBy: { updatedAt: 'desc' },
    });
    return sessions.map(toChatSessionResponse);
  }

  async getHistory(userId: string, sessionId: string) {
    await this.getSessionForUser(userId, sessionId);
    const messages = await this.prisma.chatMessage.findMany({
      where: { idSession: sessionId },
      orderBy: { createdAt: 'asc' },
    });
    return messages.map(toChatMessageResponse);
  }

  async getLatestHistory(userId: string) {
    await this.ensureUser(userId);
    const session = await this.prisma.chatSession.findFirst({
      where: { idUtilisateur: userId },
      orderBy: { updatedAt: 'desc' },
    });
    if (!session) return { sessionId: null, messages: [] };

    const messages = await this.prisma.chatMessage.findMany({
      where: { idSession: session.idSession },
      orderBy: { createdAt: 'asc' },
    });

    return {
      sessionId: session.idSession,
      messages: messages.map(toChatMessageResponse),
    };
  }

  async deleteSession(userId: string, sessionId: string) {
    await this.getSessionForUser(userId, sessionId);
    await this.prisma.chatSession.delete({ where: { idSession: sessionId } });
    return { message: 'Session deleted' };
  }

  private async buildContext(userId: string, message: string) {
    const parts: string[] = [];

    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (user?.client) {
      const allergies = user.client.allergies ?? [];
      const prefs = user.client.preferencesAlimentaires ?? [];
      parts.push(
        `CLIENT PROFILE:\n` +
          `- Allergies: ${allergies.length ? allergies.join(', ') : 'None'}\n` +
          `- Preferences: ${prefs.length ? prefs.join(', ') : 'None'}`,
      );
    }

    const lower = message.toLowerCase();
    const asksForOffers =
      lower.includes('offer') ||
      lower.includes('offers') ||
      lower.includes('promo') ||
      lower.includes('promotion') ||
      lower.includes('promotions') ||
      lower.includes('offre') ||
      lower.includes('offres');

    const isGeneralQuestion =
      lower.includes('7anouty') ||
      lower.includes('what is') ||
      lower.includes('who are you') ||
      lower.includes('help') ||
      lower.includes('how does it work');

    if (isGeneralQuestion) {
      return parts.join('\n\n');
    }

    const wantsAll = WANTS_ALL_TRIGGERS.some((trigger) =>
      lower.includes(trigger.toLowerCase()),
    );

    if (wantsAll) {
      const total = await this.prisma.produit.count();
      const sample = await this.prisma.produit.findMany({
        take: 4,
        orderBy: { idProduit: 'desc' },
      });
      if (sample.length) {
        parts.push(
          `PRODUCTS SUMMARY:\n` +
            `- Total products: ${total}\n` +
            `- Sample products:\n` +
            sample.map((p) => `  - ${p.nomProduit} | ${p.prixP} DA`).join('\n'),
        );
      }
    } else {
      const keywords = this.translateKeywords(message);

      if (keywords.length) {
        const products = await this.prisma.produit.findMany({
          where: {
            OR: keywords.map((k) => ({
              nomProduit: { contains: k, mode: 'insensitive' },
            })),
          },
          take: 5,
        });

        if (products.length) {
          parts.push(
            `MATCHING PRODUCTS:\n` +
              products
                .map(
                  (p) =>
                    `- ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite} | rayon=${p.rayon}` +
                    (p.labelsAlimentaires?.length
                      ? ` | labels=${p.labelsAlimentaires.join(', ')}`
                      : '') +
                    (p.ingredients?.length
                      ? ` | ingredients=${p.ingredients.join(', ')}`
                      : ''),
                )
                .join('\n'),
          );
        } else {
          parts.push(`MATCHING PRODUCTS:\nNo products found for this query.`);
        }
      }
    }

    const now = new Date();
    const offers = await this.prisma.offre.findMany({
      where: { dateDebut: { lte: now }, dateFin: { gte: now } },
      take: 5,
    });

    if (offers.length) {
      parts.push(
        `ACTIVE OFFERS:\n` +
          offers
            .map(
              (o) =>
                `- ${o.typeOffre} | ${o.tauxReduction ?? ''}${o.tauxReduction ? '%' : ''}`,
            )
            .join('\n'),
      );
    }
    if (asksForOffers) {
      const activeProductOffers = await this.prisma.produitOffre.findMany({
        where: {
          offre: {
            dateDebut: { lte: now },
            dateFin: { gte: now },
          },
        },
        include: {
          produit: true,
          offre: true,
        },
        take: 5,
      });

      if (activeProductOffers.length) {
        parts.push(
          `ACTIVE OFFERS:\n` +
            activeProductOffers
              .map(
                (po) =>
                  `- ${po.produit.nomProduit} | ${po.offre.typeOffre} | ` +
                  `${po.offre.tauxReduction ?? po.offre.prixPromo ?? ''}` +
                  `${po.offre.tauxReduction ? '%' : ' DA'}`,
              )
              .join('\n'),
        );
      } else {
        parts.push(`ACTIVE OFFERS:\nNo active offers right now.`);
      }
    }

    return parts.join('\n\n');
  }
}
