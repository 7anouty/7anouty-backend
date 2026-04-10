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

// ─────────────────────────────────────────────────────────────
// Arabic / Darija → French product keyword translation map
// Add more entries as your catalog grows
// ─────────────────────────────────────────────────────────────
const DARIJA_TO_FR: Record<string, string[]> = {
  // Dairy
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

  // Grains
  pasta: ['pâtes', 'pasta'],
  باستا: ['pâtes', 'pasta'],
  معكرونة: ['pâtes', 'macaroni'],
  riz: ['riz', 'rice'],
  روز: ['riz', 'rice'],
  couscous: ['couscous'],
  كسكس: ['couscous'],
  semoule: ['semoule'],
  سميد: ['semoule'],

  // Beverages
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

  // Produce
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

  // Common queries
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

// Trigger phrases for "show all products" in Arabic/Darija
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

  // ─────────────────────────────────────────────────────────────
  // Translate Darija/Arabic keywords → French DB search terms
  // ─────────────────────────────────────────────────────────────
  private translateKeywords(message: string): string[] {
    const translated = new Set<string>();

    // Check each Darija key against the message
    for (const [darijaKey, frTerms] of Object.entries(DARIJA_TO_FR)) {
      if (message.toLowerCase().includes(darijaKey.toLowerCase())) {
        frTerms.forEach((t) => translated.add(t));
      }
    }

    // Also keep original Latin words (length > 2) in case they're French/English product names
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
      take: 30,
    });

    const systemPrompt = this.loadSystemPrompt();
    const context = await this.buildContext(userId, dto.message);

    const runtimeGuard = `
CRITICAL LANGUAGE ENFORCEMENT — READ BEFORE ANSWERING:

Step 1 — Check the LAST user message language:
  - Contains Arabic letters (ا ب ت ث...)? → Write ONLY in Algerian Darija Arabic script
  - Contains 7, 3, 9 with Latin letters? → Write ONLY in Latin Algerian Darija
  - English words only? → Reply ONLY in English
  - French words only? → Reply ONLY in French

Step 2 — Algerian dialect check (scan your answer before sending):
  FORBIDDEN Moroccan words → replace with Algerian:
    bghit     → n7ab / nhab
    3afak     → 3iich / min fadlek
    fin kayn  → win kayn
    wach      → wash
    mzyan     → mezyan
    bzzaf     → barsha / bezzaf (DZ spelling)

Step 3 — Keep answers SHORT, NATURAL, FRIENDLY. Max 4-5 sentences.
NEVER start with "As-salamu alaykum" or formal Arabic (فصحى).
`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'system', content: runtimeGuard },
      // FIX: context was being appended TWICE before — now only once
      ...(context
        ? [
            {
              role: 'system',
              content:
                `IMPORTANT CONTEXT — USE THIS DATA TO ANSWER:\n\n${context}\n\n` +
                `RULES: Use ONLY this data. If a product is not listed here, say it is not available. NEVER invent prices or stock.`,
            },
          ]
        : []),
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ];

    const body = {
      model: process.env.CHATBOT_MODEL ?? 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.4,
      max_tokens: 1500,
      top_p: 0.9,
    };

    const chatUrl = process.env.CHATBOT_URL;
    if (!chatUrl) {
      throw new Error('CHATBOT_URL is not set');
    }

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

    // Support both OpenAI-style (Groq/Llama) and HuggingFace Jais response formats
    const reply =
      data?.choices?.[0]?.message?.content ?? // Groq / OpenAI format
      data?.[0]?.generated_text ??             // HuggingFace Jais format
      data?.generated_text ??                  // HuggingFace alternate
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

    // FIX: Added Arabic/Darija triggers for "show all products"
    const wantsAll = WANTS_ALL_TRIGGERS.some((trigger) =>
      lower.includes(trigger.toLowerCase()),
    );

    if (wantsAll) {
      const total = await this.prisma.produit.count();
      const sample = await this.prisma.produit.findMany({
        take: 10,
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
      // FIX: Use the Darija→French keyword translator instead of raw message words
      const keywords = this.translateKeywords(message);

      if (keywords.length) {
        const products = await this.prisma.produit.findMany({
          where: {
            OR: keywords.map((k) => ({
              nomProduit: { contains: k, mode: 'insensitive' },
            })),
          },
          take: 10,
        });

        if (products.length) {
          parts.push(
            `MATCHING PRODUCTS:\n` +
              products
                .map(
                  (p) =>
                    `- ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite}` +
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
          // Tell the model explicitly so it doesn't hallucinate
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

    return parts.join('\n\n');
  }
}