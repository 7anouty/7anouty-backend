import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PreferenceAlimentaire } from '@prisma/client';
import { prisma } from '../prisma.client';
import { SendChatDto } from './dto/send-chat.dto';
import {
  toChatMessageResponse,
  toChatSessionResponse,
} from './mappers/chat.mapper';

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  lait: ['lait', 'milk', 'حليب'],
  fromage: ['fromage', 'cheese', 'جبن'],
  beurre: ['beurre', 'butter', 'زبدة'],
  yaourt: ['yaourt', 'yogurt', 'زبادي'],
  danone: ['danone'],
  pasta: ['pates', 'pasta', 'معكرونة'],
  riz: ['riz', 'rice', 'أرز'],
  couscous: ['couscous', 'كسكس'],
  semoule: ['semoule', 'سميد'],
  jus: ['jus', 'juice', 'عصير'],
  eau: ['eau', 'water', 'ماء'],
  cola: ['cola', 'coca'],
  cafe: ['cafe', 'coffee', 'قهوة'],
  the: ['tea', 'شاي'],
  tomate: ['tomate', 'tomato', 'طماطم'],
  pomme: ['pomme', 'apple', 'تفاح'],
  banane: ['banane', 'banana', 'موز'],
  poulet: ['poulet', 'chicken', 'دجاج'],
  viande: ['viande', 'meat', 'لحم'],
  promo: ['promo', 'promotion', 'offre', 'عرض', 'عروض'],
  sucre: ['sucre', 'sugar', 'سكر'],
  farine: ['farine', 'flour', 'دقيق'],
  huile: ['huile', 'oil', 'زيت'],
  sel: ['sel', 'salt', 'ملح'],
};

const WANTS_ALL_TRIGGERS = [
  'all products',
  'tous les produits',
  'produits disponibles',
  'all available products',
  'available products',
  'كل المنتجات',
  'جميع المنتجات',
  'show products',
  'liste des produits',
];

// ── Semantic category map ────────────────────────────────────────────────────
// Maps every natural-language way of naming a category → CategorieProduit enum
const CATEGORY_MAP: Record<string, string[]> = {
  LAITIER: [
    'laitier',
    'laitiers',
    'laitière',
    'laitières',
    'produit laitier',
    'produits laitiers',
    'dairy',
    'dairy products',
    'milk products',
    'منتجات الألبان',
    'ألبان',
    'حليبيات',
  ],
  BOISSON: [
    'boisson',
    'boissons',
    'drink',
    'drinks',
    'beverage',
    'beverages',
    'مشروب',
    'مشروبات',
  ],
  BOULANGERIE: [
    'boulangerie',
    'boulangeries',
    'pain',
    'bakery',
    'bread',
    'viennoiserie',
    'مخبزة',
    'خبز',
    'مخبوزات',
  ],
  EPICERIE: [
    'epicerie',
    'épicerie',
    'épiceries',
    'grocery',
    'groceries',
    'sec',
    'produits secs',
    'dry goods',
    'staples',
    'بقالة',
    'مواد غذائية',
  ],
  FRUITS_LEGUMES: [
    'fruit',
    'fruits',
    'légume',
    'légumes',
    'legume',
    'legumes',
    'fruits et légumes',
    'produce',
    'fresh produce',
    'فاكهة',
    'خضروات',
    'خضر',
    'فواكه',
  ],
  VIANDE: [
    'viande',
    'viandes',
    'meat',
    'meats',
    'poulet',
    'chicken',
    'boeuf',
    'beef',
    'agneau',
    'lamb',
    'lحم',
    'لحم',
    'دجاج',
  ],
  SURGELE: [
    'surgelé',
    'surgelés',
    'surgelée',
    'frozen',
    'frozen food',
    'مجمد',
    'مجمدات',
  ],
  SNACK: [
    'snack',
    'snacks',
    'chips',
    'gâteau',
    'gâteaux',
    'biscuit',
    'biscuits',
    'gouter',
    'goûter',
    'وجبة خفيفة',
    'سناك',
    'حلويات',
  ],
};

// ── Semantic label map ────────────────────────────────────────────────────────
// Maps natural language → PreferenceAlimentaire enum values
const LABEL_MAP: Record<string, string[]> = {
  BIO: ['bio', 'biologique', 'organic', 'بيو', 'عضوي'],
  VEGAN: ['vegan', 'végétalien', 'végétalienne', 'plant-based', 'نباتي كامل'],
  VEGETARIEN: ['végétarien', 'végétarienne', 'vegetarian', 'végé', 'نباتي'],
  SANS_AROME: [
    'sans arôme',
    'sans arome',
    'no artificial flavour',
    'بدون نكهات',
  ],
  SANS_COLORANT: ['sans colorant', 'no artificial colour', 'بدون ملونات'],
};

// ── Semantic allergen map ─────────────────────────────────────────────────────
// Maps natural language allergen names → Composants enum values
const ALLERGEN_MAP: Record<string, string[]> = {
  GLUTEN: ['gluten', 'blé', 'wheat', 'غلوتين', 'قمح'],
  LAIT: ['lait', 'lactose', 'milk', 'dairy', 'lacto', 'حليب', 'لاكتوز'],
  OEUFS: ['oeuf', 'oeufs', 'egg', 'eggs', 'بيض'],
  NOIX: [
    'noix',
    'nuts',
    'amandes',
    'cacahuète',
    'peanut',
    'almond',
    'مكسرات',
    'فول سوداني',
  ],
  POISSON: ['poisson', 'fish', 'سمك'],
  GELATINE: ['gélatine', 'gelatine', 'gelatin', 'جيلاتين'],
  FARINE: ['farine', 'flour', 'دقيق'],
  SUCRE: ['sucre', 'sugar', 'سكر'],
  SEL: ['sel', 'salt', 'ملح'],
  HUILE_VEGETALE: [
    'huile végétale',
    'huile vegetale',
    'vegetable oil',
    'زيت نباتي',
  ],
  BEURRE: ['beurre', 'butter', 'زبدة'],
};

// ── Negation words (used to detect exclusion intent) ─────────────────────────
const NEGATION_WORDS = [
  'sans',
  'without',
  'no ',
  'not ',
  'except',
  'excluding',
  'avoid',
  'allergic',
  'allergie',
  'allergi',
  'intolérant',
  'intolerant',
  'بدون',
  'بلا',
  'ما يحتويش',
  'حساسية',
];

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'you',
  'can',
  'how',
  'what',
  'give',
  'info',
  'about',
  'tell',
  'have',
  'this',
  'that',
  'its',
  'with',
  'from',
  'was',
]);

type HistoryEntry = {
  role: string;
  content: string;
};

@Injectable()
export class ChatService {
  private readonly prisma = prisma;
  private readonly logger = new Logger(ChatService.name);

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
    const lowerMessage = message.toLowerCase();

    // Only add synonym groups when a synonym appears as a whole word (not a substring)
    for (const [baseKeyword, synonyms] of Object.entries(KEYWORD_SYNONYMS)) {
      if (
        synonyms.some((term) => {
          // Use word-boundary matching for Latin terms, substring for Arabic
          if (/[\u0600-\u06FF]/.test(term)) {
            return lowerMessage.includes(term.toLowerCase());
          }
          const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp(`\\b${escaped}\\b`, 'i').test(lowerMessage);
        })
      ) {
        synonyms.forEach((term) => translated.add(term));
        translated.add(baseKeyword);
      }
    }

    // Only add extra Latin words that are NOT stopwords and are meaningful (≥4 chars)
    const latinWords = lowerMessage
      .split(/\s+/)
      .filter(
        (word) =>
          /^[a-z]{4,}$/.test(word) &&
          !STOPWORDS.has(word) &&
          // Skip question/navigation/attribute words that are NOT product names.
          // These are words that appear in attribute questions ("how much does it
          // cost?", "is it available?") but never in a product name.
          ![
            // navigation
            'find',
            'where',
            'locate',
            'located',
            'aisle',
            'rayon',
            'tell',
            'show',
            'give',
            'want',
            'need',
            'please',
            'look',
            'looking',
            // price / quantity question words
            'cost',
            'much',
            'does',
            'price',
            'prix',
            'combien',
            'coute',
            'coûte',
            'costs',
            'worth',
            'cheap',
            'expensive',
            // stock/availability question words
            'available',
            'availability',
            'stock',
            'have',
            'sell',
            'selling',
            'stocked',
            'left',
            'remaining',
            // general filler
            'like',
            'know',
            'more',
            'info',
            'information',
            'details',
            'data',
            'tell',
            'explain',
            'describe',
            'list',
            'many',
            'much',
            'some',
            'your',
            'their',
            'which',
            'when',
            'does',
            'also',
            'just',
            'only',
            'even',
            'same',
            'other',
            'another',
            'else',
          ].includes(word),
      )
      .slice(0, 5);

    latinWords.forEach((word) => translated.add(word));

    return [...translated].slice(0, 12);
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
      take: 20,
    });

    // The last assistant message is the key memory anchor.
    // If the bot said "here are similar products: a, b, c" and the user
    // replies just "b", we resolve "b" against what the bot last said.
    const lastAssistantReply =
      [...history].reverse().find((m) => m.role === 'assistant')?.content ?? '';

    const systemPrompt = this.loadSystemPrompt();
    const recentConversation = history
      .map((message) => `${message.role}: ${message.content}`)
      .join('\n');

    const context = await this.buildContext(
      userId,
      `${recentConversation}\nuser: ${dto.message}`,
      dto.message,
      lastAssistantReply,
    );

    const chitchat = this.isChitchat(dto.message);

    // ── Runtime guard: strict for product queries, open for chitchat ──────────
    const runtimeGuard = chitchat
      ? `
You are a warm, friendly in-store assistant for 7anouty.
The user is chatting casually — respond naturally and conversationally.
You can talk about anything: feelings, small talk, jokes, compliments, advice.
Keep the tone friendly and human. You may ask follow-up questions.
Reply in the same language as the user.
Never output speaker labels such as USER: or ASSISTANT:.
`
      : `
Use the provided store context when available.
If a product is listed in context, use its real price, stock, rayon, and offer information.
If information is missing from context, say only that this specific information is not available right now.
Do not invent products, prices, stock, or promotions.
If the user's question is ambiguous (no product named), ask which product they mean.
Keep the answer concise and helpful.
Reply in the same language as the user.
Never output speaker labels such as USER: or ASSISTANT:.
`;

    // ── Context block: inject store data only for product queries ─────────────
    const contextBlock = chitchat
      ? '' // no store data needed for chitchat
      : context
        ? `CRITICAL: You have been given real-time product data below. Use ONLY this data.\n\n${context}\n\nDo NOT invent prices, stock, or product names.`
        : `IMPORTANT: No product data is available for this query. If the user asks about a specific product's price or stock, say only "I don't have that information right now."`;

    const systemParts = [systemPrompt, runtimeGuard];
    if (contextBlock) systemParts.push(contextBlock);
    const systemContent = systemParts.join('\n\n---\n\n');

    const messages = [
      { role: 'system', content: systemContent },
      ...history.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    ];

    const body = {
      model: process.env.CHATBOT_MODEL ?? 'gemini-2.0-flash',
      messages,
      // Higher temperature for natural chitchat, lower for factual product queries
      temperature: chitchat ? 0.8 : 0.3,
      max_tokens: chitchat ? 300 : 600,
      top_p: 0.9,
    };

    this.logger.log(`Context sent to bot:\n${context || '(empty)'}`);
    this.logger.log(
      `Keywords extracted: ${this.translateKeywords(dto.message).join(', ') || '(none)'}`,
    );

    let reply: string;

    if (this.shouldUseDeterministicFallback(dto.message)) {
      reply = await this.buildFallbackReply(userId, dto.message, history);
    } else {
      try {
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

        reply =
          data?.choices?.[0]?.message?.content ??
          data?.[0]?.generated_text ??
          data?.generated_text ??
          '';

        reply = this.cleanReply(reply);

        if (!reply) {
          reply = await this.buildFallbackReply(userId, dto.message, history);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : 'Unknown chatbot provider error';

        this.logger.warn(
          `External chatbot failed, falling back to Prisma context: ${errorMessage}`,
        );

        reply = await this.buildFallbackReply(userId, dto.message, history);
      }
    }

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

  private async buildFallbackReply(
    userId: string,
    message: string,
    history: HistoryEntry[],
  ) {
    const lower = message.toLowerCase();
    const language = this.detectLanguage(lower);

    // ── Allergy-safe product list ─────────────────────────────────────────────
    if (this.isAllergyProfileMatchRequest(lower)) {
      const user = await this.prisma.utilisateur.findUnique({
        where: { idUtilisateur: userId },
        include: { client: true },
      });
      const userAllergies = (user?.client?.allergies ?? []) as string[];
      return this.buildAllergyProfileMatchList(userAllergies, language);
    }

    // ── Preference-matched product list ──────────────────────────────────────
    if (this.isPreferenceMatchRequest(lower)) {
      const user = await this.prisma.utilisateur.findUnique({
        where: { idUtilisateur: userId },
        include: { client: true },
      });
      const userPreferences = (user?.client?.preferencesAlimentaires ??
        []) as string[];
      return this.buildPreferenceMatchList(userPreferences, language);
    }

    if (this.isAbout7anouty(lower)) {
      if (language === 'fr') {
        return "7anouty est une plateforme de supermarché intelligent qui combine des caddies connectés, une application mobile, des recommandations personnalisées et un paiement fluide sans file d'attente.";
      }

      if (language === 'ar') {
        return '7anouty هو نظام سوبرماركت ذكي يجمع بين العربات المتصلة، وتطبيق الهاتف، والتوصيات المخصصة، والدفع السلس بدون طوابير.';
      }

      return '7anouty is a smart supermarket platform that combines connected carts, a mobile app, personalized recommendations, and frictionless checkout.';
    }

    const products = await this.resolveRelevantProducts(message, history);

    if (this.isOfferQuestion(lower)) {
      return this.buildOfferFallbackReply(products, language);
    }

    if (!products.length) {
      if (this.isFollowUpQuestion(lower)) {
        if (language === 'fr') {
          return 'De quel produit parlez-vous exactement ?';
        }

        if (language === 'ar') {
          return 'ما هو المنتج الذي تقصده بالضبط؟';
        }

        return 'Which product do you mean exactly?';
      }

      if (language === 'fr') {
        return "Je n'ai trouvé aucun produit correspondant dans les données du magasin.";
      }

      if (language === 'ar') {
        return 'لم أجد منتجاً مطابقاً في بيانات المتجر.';
      }

      return "I couldn't find a matching product in the store data.";
    }

    const product = products[0];

    // If multiple products matched and the user asked a location/stock question,
    // it is safer to disambiguate than to silently pick the first result.
    if (
      products.length > 1 &&
      (this.isRayonQuestion(lower) ||
        this.isPriceQuestion(lower) ||
        this.isStockQuestion(lower))
    ) {
      const names = products
        .slice(0, 4)
        .map((p) => p.nomProduit)
        .join(', ');

      if (language === 'fr') {
        return `J'ai trouvé plusieurs produits correspondants : ${names}. Lequel voulez-vous ?`;
      }
      if (language === 'ar') {
        return `وجدت عدة منتجات مطابقة: ${names}. أيّها تقصد؟`;
      }
      return `I found several matching products: ${names}. Which one do you mean?`;
    }

    const category = String(product.categorie).replace(/_/g, ' ');

    if (this.isPriceQuestion(lower)) {
      if (language === 'fr') {
        return `Le prix de ${product.nomProduit} est de ${product.prixP} DA.`;
      }

      if (language === 'ar') {
        return `سعر ${product.nomProduit} هو ${product.prixP} دج.`;
      }

      return `${product.nomProduit} costs ${product.prixP} DA.`;
    }

    if (this.isRayonQuestion(lower)) {
      if (language === 'fr') {
        return `${product.nomProduit} se trouve au rayon ${product.rayon}.`;
      }

      if (language === 'ar') {
        return `${product.nomProduit} يوجد في الرف أو القسم ${product.rayon}.`;
      }

      return `${product.nomProduit} is in aisle ${product.rayon}.`;
    }

    if (this.isCategoryQuestion(lower)) {
      if (language === 'fr') {
        return `${product.nomProduit} appartient à la catégorie ${category}.`;
      }

      if (language === 'ar') {
        return `${product.nomProduit} ينتمي إلى فئة ${category}.`;
      }

      return `${product.nomProduit} is in the ${category} category.`;
    }

    if (this.isStockQuestion(lower)) {
      if (product.quantite > 0) {
        if (language === 'fr') {
          return `Oui, ${product.nomProduit} est disponible avec ${product.quantite} unité(s) en stock.`;
        }

        if (language === 'ar') {
          return `نعم، ${product.nomProduit} متوفر حالياً وبكمية ${product.quantite}.`;
        }

        return `Yes, ${product.nomProduit} is available with ${product.quantite} unit(s) in stock.`;
      }

      if (language === 'fr') {
        return `${product.nomProduit} n'est pas disponible actuellement.`;
      }

      if (language === 'ar') {
        return `${product.nomProduit} غير متوفر حالياً.`;
      }

      return `${product.nomProduit} is not currently available.`;
    }

    if (this.isFreshnessQuestion(lower)) {
      const mentionsFresh = /fra[iî]che|fresh/i.test(product.nomProduit);
      if (mentionsFresh) {
        if (language === 'fr') {
          return `Oui, ${product.nomProduit} est indiqué comme produit frais.`;
        }

        if (language === 'ar') {
          return `نعم، ${product.nomProduit} مذكور كمنتج طازج.`;
        }

        return `Yes, ${product.nomProduit} is listed as a fresh product.`;
      }

      if (language === 'fr') {
        return `Je n'ai pas d'information précise sur la fraîcheur de ${product.nomProduit}, mais il est classé dans la catégorie ${category}.`;
      }

      if (language === 'ar') {
        return `لا أملك معلومة دقيقة عن مدى طزاجة ${product.nomProduit}، لكنه مصنف ضمن فئة ${category}.`;
      }

      return `I don't have a dedicated freshness field for ${product.nomProduit}, but it is listed in the ${category} category.`;
    }

    if (this.isWeightQuestion(lower)) {
      if (product.poids > 0) {
        if (language === 'fr') {
          return `Le poids enregistré pour ${product.nomProduit} est de ${product.poids}.`;
        }

        if (language === 'ar') {
          return `الوزن المسجل لمنتج ${product.nomProduit} هو ${product.poids}.`;
        }

        return `${product.nomProduit} has a weight of ${product.poids}.`;
      }

      if (language === 'fr') {
        return `Je n'ai pas de poids enregistré pour ${product.nomProduit}.`;
      }

      if (language === 'ar') {
        return `لا يوجد وزن مسجل حالياً للمنتج ${product.nomProduit}.`;
      }

      return `I don't have a recorded weight for ${product.nomProduit}.`;
    }

    if (this.isRatingQuestion(lower)) {
      if (product.noteGenerale > 0) {
        if (language === 'fr') {
          return `La note de ${product.nomProduit} est de ${product.noteGenerale}.`;
        }

        if (language === 'ar') {
          return `تقييم ${product.nomProduit} هو ${product.noteGenerale}.`;
        }

        return `${product.nomProduit} has a rating of ${product.noteGenerale}.`;
      }

      if (language === 'fr') {
        return `${product.nomProduit} n'a pas encore de note enregistrée.`;
      }

      if (language === 'ar') {
        return `لا يوجد تقييم مسجل حالياً للمنتج ${product.nomProduit}.`;
      }

      return `${product.nomProduit} does not have a recorded rating yet.`;
    }

    if (this.isLabelsQuestion(lower)) {
      if (product.labelsAlimentaires?.length) {
        if (language === 'fr') {
          return `${product.nomProduit} porte les labels suivants : ${product.labelsAlimentaires.join(', ')}.`;
        }

        if (language === 'ar') {
          return `الملصقات الغذائية الخاصة بمنتج ${product.nomProduit} هي: ${product.labelsAlimentaires.join('، ')}.`;
        }

        return `${product.nomProduit} has the following labels: ${product.labelsAlimentaires.join(', ')}.`;
      }

      if (language === 'fr') {
        return `${product.nomProduit} n'a pas de labels alimentaires enregistrés.`;
      }

      if (language === 'ar') {
        return `لا توجد ملصقات غذائية مسجلة حالياً للمنتج ${product.nomProduit}.`;
      }

      return `${product.nomProduit} does not have recorded food labels.`;
    }

    if (this.isIngredientsQuestion(lower)) {
      if (product.ingredients?.length) {
        if (language === 'fr') {
          return `Les ingrédients de ${product.nomProduit} sont : ${product.ingredients.join(', ')}.`;
        }

        if (language === 'ar') {
          return `مكونات ${product.nomProduit} هي: ${product.ingredients.join('، ')}.`;
        }

        return `${product.nomProduit} contains: ${product.ingredients.join(', ')}.`;
      }

      if (language === 'fr') {
        return `Aucun ingrédient n'est enregistré pour ${product.nomProduit}.`;
      }

      if (language === 'ar') {
        return `لا توجد مكونات مسجلة حالياً للمنتج ${product.nomProduit}.`;
      }

      return `${product.nomProduit} does not have recorded ingredients.`;
    }

    if (this.isAllergyQuestion(lower)) {
      const user = await this.prisma.utilisateur.findUnique({
        where: { idUtilisateur: userId },
        include: { client: true },
      });

      const userAllergies = user?.client?.allergies ?? [];
      const productIngredients = product.ingredients ?? [];
      const matchingAllergies = userAllergies.filter((allergy) =>
        productIngredients.includes(allergy),
      );

      if (matchingAllergies.length) {
        if (language === 'fr') {
          return `${product.nomProduit} contient des éléments qui correspondent à vos allergies : ${matchingAllergies.join(', ')}.`;
        }

        if (language === 'ar') {
          return `${product.nomProduit} يحتوي على عناصر تتوافق مع حساسياتك: ${matchingAllergies.join('، ')}.`;
        }

        return `${product.nomProduit} contains items that match your recorded allergies: ${matchingAllergies.join(', ')}.`;
      }

      if (productIngredients.length || product.labelsAlimentaires?.length) {
        if (language === 'fr') {
          return `${product.nomProduit} n'a pas d'allergène déclaré correspondant à votre profil. Ingrédients enregistrés : ${productIngredients.join(', ') || 'aucun'}. Labels : ${product.labelsAlimentaires?.join(', ') || 'aucun'}.`;
        }

        if (language === 'ar') {
          return `${product.nomProduit} لا يحتوي على حساسية مطابقة لملفك حسب البيانات المسجلة. المكونات: ${productIngredients.join('، ') || 'لا توجد'}. الملصقات: ${product.labelsAlimentaires?.join('، ') || 'لا توجد'}.`;
        }

        return `${product.nomProduit} does not show a recorded allergen match with your profile. Recorded ingredients: ${productIngredients.join(', ') || 'none'}. Labels: ${product.labelsAlimentaires?.join(', ') || 'none'}.`;
      }

      if (language === 'fr') {
        return `Je n'ai pas assez de données allergènes enregistrées pour confirmer cela sur ${product.nomProduit}.`;
      }

      if (language === 'ar') {
        return `لا أملك بيانات كافية عن الحساسية لتأكيد ذلك بالنسبة إلى ${product.nomProduit}.`;
      }

      return `I do not have enough recorded allergen data to confirm that for ${product.nomProduit}.`;
    }

    if (this.isHealthQuestion(lower)) {
      const details: string[] = [];

      if (product.labelsAlimentaires?.length) {
        details.push(
          language === 'fr'
            ? `labels: ${product.labelsAlimentaires.join(', ')}`
            : language === 'ar'
              ? `الملصقات: ${product.labelsAlimentaires.join('، ')}`
              : `labels: ${product.labelsAlimentaires.join(', ')}`,
        );
      }

      if (product.ingredients?.length) {
        details.push(
          language === 'fr'
            ? `ingrédients: ${product.ingredients.join(', ')}`
            : language === 'ar'
              ? `المكونات: ${product.ingredients.join('، ')}`
              : `ingredients: ${product.ingredients.join(', ')}`,
        );
      }

      if (details.length) {
        if (language === 'fr') {
          return `Je ne peux pas donner un avis médical, mais pour ${product.nomProduit}, j'ai ces informations : ${details.join(' | ')}.`;
        }

        if (language === 'ar') {
          return `لا أستطيع تقديم نصيحة طبية، لكن بالنسبة إلى ${product.nomProduit} لدي هذه المعلومات: ${details.join(' | ')}.`;
        }

        return `I cannot give medical advice, but for ${product.nomProduit} I have these details: ${details.join(' | ')}.`;
      }

      if (language === 'fr') {
        return `Je n'ai pas assez d'informations nutritionnelles ou de composition pour juger si ${product.nomProduit} est sain.`;
      }

      if (language === 'ar') {
        return `لا أملك معلومات غذائية أو معلومات تركيب كافية لأحكم إن كان ${product.nomProduit} صحياً أم لا.`;
      }

      return `I do not have enough nutrition or composition data to judge whether ${product.nomProduit} is healthy.`;
    }

    if (language === 'fr') {
      return `${product.nomProduit} coûte ${product.prixP} DA, se trouve au rayon ${product.rayon}, et le stock actuel est de ${product.quantite}.`;
    }

    if (language === 'ar') {
      return `${product.nomProduit} سعره ${product.prixP} دج، ويوجد في القسم ${product.rayon}، والكمية الحالية في المخزون هي ${product.quantite}.`;
    }

    return `${product.nomProduit} costs ${product.prixP} DA, is in aisle ${product.rayon}, and the current stock is ${product.quantite}.`;
  }

  /**
   * Detects ordinal selection intent ("the second one", "gimme the first",
   * "le deuxième", "الثاني", "#2", "option 2", etc.) and returns the
   * 1-based index the user picked, or null if no ordinal found.
   */
  private extractOrdinalSelection(message: string): number | null {
    const lower = message.toLowerCase().trim();

    // Digit patterns: "2", "#2", "number 2", "option 2", "item 2", "no 2", "no. 2"
    const digitMatch = lower.match(
      /(?:^|\b)(?:#|number\s*|option\s*|item\s*|no\.?\s*)?(\d+)(?:\b|$)/,
    );

    // Ordinal words → index map
    const ORDINALS: Record<string, number> = {
      // English
      first: 1,
      '1st': 1,
      second: 2,
      '2nd': 2,
      third: 3,
      '3rd': 3,
      fourth: 4,
      '4th': 4,
      fifth: 5,
      '5th': 5,
      // Slang / informal
      'the first': 1,
      'the second': 2,
      'the third': 3,
      'the fourth': 4,
      'the fifth': 5,
      'first one': 1,
      'second one': 2,
      'third one': 3,
      'fourth one': 4,
      'fifth one': 5,
      'the first one': 1,
      'the second one': 2,
      'the third one': 3,
      'the fourth one': 4,
      'the fifth one': 5,
      'number one': 1,
      'number two': 2,
      'number three': 3,
      'number four': 4,
      'number five': 5,
      'option one': 1,
      'option two': 2,
      'option three': 3,
      'option four': 4,
      'option five': 5,
      'the one': 1,
      // French
      premier: 1,
      première: 1,
      'le premier': 1,
      'la première': 1,
      deuxième: 2,
      'le deuxième': 2,
      'la deuxième': 2,
      troisième: 3,
      'le troisième': 3,
      quatrième: 4,
      cinquième: 5,
      'premier choix': 1,
      'deuxième choix': 2,
      'troisième choix': 3,
      'numéro un': 1,
      'numéro deux': 2,
      'numéro trois': 3,
      'numero un': 1,
      'numero deux': 2,
      'numero trois': 3,
      // Arabic MSA + Darija
      الأول: 1,
      الاول: 1,
      الأولى: 1,
      الاولى: 1,
      الثاني: 2,
      الثانية: 2,
      الثالث: 3,
      الثالثة: 3,
      الرابع: 4,
      الرابعة: 4,
      الخامس: 5,
      الخامسة: 5,
      'رقم واحد': 1,
      'رقم اثنين': 2,
      'رقم ثلاثة': 3,
      'الأول منهم': 1,
      'الثاني منهم': 2,
      'الثالث منهم': 3,
      'الأول منها': 1,
      'الثاني منها': 2,
      'الثالث منها': 3,
      // Darija
      لول: 1,
      اللول: 1,
      الوول: 1,
      تاني: 2,
      التاني: 2,
      تالت: 3,
      التالت: 3,
      رابع: 4,
      الرابع: 4,
    };

    for (const [phrase, idx] of Object.entries(ORDINALS)) {
      if (lower.includes(phrase.toLowerCase())) return idx;
    }

    if (digitMatch) {
      const n = parseInt(digitMatch[1], 10);
      if (n >= 1 && n <= 10) return n;
    }

    return null;
  }

  private async resolveRelevantProducts(
    message: string,
    history: HistoryEntry[],
  ) {
    // Step 0: ordinal selection — user says "the second one", "#2", etc.
    // Look up that position in the product list the bot last mentioned.
    const ordinal = this.extractOrdinalSelection(message);
    if (ordinal !== null) {
      const lastAssistantForOrdinal =
        [...history].reverse().find((m) => m.role === 'assistant')?.content ??
        '';
      if (lastAssistantForOrdinal) {
        const listedProducts = await this.findProductsByText(
          lastAssistantForOrdinal,
        );
        if (listedProducts.length >= ordinal) {
          return [listedProducts[ordinal - 1]];
        }
        // ordinal out of range — fall through to normal resolution
      }
    }

    // Step 1: current message has an explicit product keyword — use it directly.
    const currentMatches = await this.findProductsByText(message);
    if (currentMatches.length) {
      return currentMatches;
    }

    // Step 2: bare attribute question (price/stock/rayon/…) with NO product name.
    // Only resolve from history when the IMMEDIATELY preceding exchange
    // was actually about a product — not a general question from a past session.
    if (!this.isFollowUpQuestion(message.toLowerCase()) && ordinal === null) {
      return [];
    }

    // The last assistant reply is the most reliable anchor: the bot just named
    // specific products there (e.g. "here are similar products: a, b, c").
    // We only use it if it actually contains product keywords — otherwise we
    // refuse to guess and return [] so the caller asks for clarification.
    const lastAssistant =
      [...history].reverse().find((m) => m.role === 'assistant')?.content ?? '';

    if (lastAssistant) {
      const fromLastReply = await this.findProductsByText(lastAssistant);
      if (fromLastReply.length) return fromLastReply;
    }

    // Last user message before this one — covers "I want fromage X" → "how much?"
    const lastUserMsg =
      [...history]
        .reverse()
        .find((m) => m.role === 'user' && m.content !== message)?.content ?? '';

    if (lastUserMsg) {
      const fromLastUser = await this.findProductsByText(lastUserMsg);
      if (fromLastUser.length) return fromLastUser;
    }

    // Nothing in the immediate context names a product → return empty so the
    // bot asks "which product do you mean?" instead of guessing from old history.
    return [];
  }

  private async findProductsByText(text: string) {
    const keywords = this.translateKeywords(text);
    if (!keywords.length) {
      return [];
    }

    // Extract the raw meaningful tokens directly from the user's message
    // (before synonym expansion). These are the "specific" terms the user typed,
    // e.g. ["cheesy"] from "fromage cheesy". We use them to boost ranking.
    const rawTokens = text
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9\u0600-\u06FF]/g, ''))
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

    const products = await this.prisma.produit.findMany({
      where: {
        OR: keywords.map((keyword) => ({
          nomProduit: { contains: keyword, mode: 'insensitive' },
        })),
      },
      // Fetch more candidates so re-ranking has enough to work with
      take: 20,
    });

    if (!products.length) return [];

    // Post-filter: keep only products where at least one keyword appears as a
    // whole word in the product name, not just as an accidental substring
    const filtered = products.filter((p) => {
      const name = p.nomProduit.toLowerCase();
      return keywords.some((kw) => {
        if (/[\u0600-\u06FF]/.test(kw)) return name.includes(kw.toLowerCase());
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(name);
      });
    });

    const candidates = filtered.length ? filtered : products;

    // Score each candidate:
    //  +3  for every raw token from the user's message that appears as a whole
    //      word in the product name (highest specificity signal)
    //  +1  for every expanded keyword that appears as a whole word in the name
    // Ties are broken by stock quantity (desc) then name (asc)
    const scored = candidates.map((p) => {
      const name = p.nomProduit.toLowerCase();
      let score = 0;

      for (const token of rawTokens) {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = /[\u0600-\u06FF]/.test(token)
          ? new RegExp(escaped, 'i')
          : new RegExp(`\\b${escaped}\\b`, 'i');
        if (pattern.test(name)) score += 3;
      }

      for (const kw of keywords) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = /[\u0600-\u06FF]/.test(kw)
          ? new RegExp(escaped, 'i')
          : new RegExp(`\\b${escaped}\\b`, 'i');
        if (pattern.test(name)) score += 1;
      }

      return { product: p, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.product.quantite !== a.product.quantite)
        return b.product.quantite - a.product.quantite;
      return a.product.nomProduit.localeCompare(b.product.nomProduit);
    });

    return scored.map((s) => s.product).slice(0, 5);
  }

  private async buildOfferFallbackReply(
    products: Array<{ idProduit: string; nomProduit: string }>,
    language: 'fr' | 'en' | 'ar',
  ) {
    const now = new Date();
    const productIds = products.map((product) => product.idProduit);

    // If specific products were matched, look for offers on those products first.
    // If none found on those products, fall back to all active offers so we
    // never falsely say "no offers" when the store has active deals.
    let activeProductOffers = await this.prisma.produitOffre.findMany({
      where: {
        ...(productIds.length ? { idProduit: { in: productIds } } : {}),
        offre: {
          dateDebut: { lte: now },
          dateFin: { gte: now },
        },
      },
      include: { produit: true, offre: true },
      take: 5,
    });

    const queriedSpecificProduct = productIds.length > 0;

    if (!activeProductOffers.length && queriedSpecificProduct) {
      // The specific product has no active offer — say so clearly,
      // then also show what other active deals exist so the user isn't left empty-handed.
      const otherOffers = await this.prisma.produitOffre.findMany({
        where: {
          offre: { dateDebut: { lte: now }, dateFin: { gte: now } },
        },
        include: { produit: true, offre: true },
        take: 5,
      });

      const productNames = products.map((p) => p.nomProduit).join(', ');

      if (!otherOffers.length) {
        if (language === 'fr') {
          return `Il n'y a pas d'offre active sur ${productNames} en ce moment, et aucune autre offre n'est disponible.`;
        }
        if (language === 'ar') {
          return `لا توجد عروض نشطة على ${productNames} حالياً، ولا توجد عروض أخرى متاحة.`;
        }
        return `There are no active offers on ${productNames} right now, and no other offers are available.`;
      }

      const otherLines = otherOffers.map((po) =>
        this.formatOfferLine(po, language),
      );

      if (language === 'fr') {
        return (
          `Pas d'offre active sur ${productNames} en ce moment.\n` +
          `Voici les offres actives du magasin:\n- ${otherLines.join('\n- ')}`
        );
      }
      if (language === 'ar') {
        return (
          `لا توجد عروض نشطة على ${productNames} حالياً.\n` +
          `إليك العروض النشطة في المتجر:\n- ${otherLines.join('\n- ')}`
        );
      }
      return (
        `No active offers on ${productNames} right now.\n` +
        `Here are the current store offers:\n- ${otherLines.join('\n- ')}`
      );
    }

    if (!activeProductOffers.length) {
      if (language === 'fr')
        return "Je n'ai trouvé aucune offre active pour le moment.";
      if (language === 'ar') return 'لا توجد عروض نشطة حالياً.';
      return "I couldn't find any active offers right now.";
    }

    const lines = activeProductOffers.map((po) =>
      this.formatOfferLine(po, language),
    );

    if (language === 'fr') return `Offres actives:\n- ${lines.join('\n- ')}`;
    if (language === 'ar') return `العروض النشطة:\n- ${lines.join('\n- ')}`;
    return `Active offers:\n- ${lines.join('\n- ')}`;
  }

  /**
   * Formats a single produitOffre row into a human-readable line in the
   * user's language (fr / ar / en).
   * Shows: product name, offer name (if any), discount type, original price, and end date.
   */
  private formatOfferLine(
    po: {
      produit: { nomProduit: string; prixP: number };
      offre: {
        nomOffre?: string | null;
        tauxReduction: number | null;
        prixPromo: number | null;
        dateFin: Date;
      };
    },
    language: 'fr' | 'en' | 'ar' = 'fr',
  ): string {
    const name = po.produit.nomProduit;
    const offerLabel = po.offre.nomOffre ? ` (${po.offre.nomOffre})` : '';
    const until = po.offre.dateFin.toISOString().slice(0, 10);

    if (po.offre.tauxReduction !== null) {
      const discounted = (
        po.produit.prixP *
        (1 - po.offre.tauxReduction / 100)
      ).toFixed(0);

      if (language === 'fr') {
        return `${name}${offerLabel} : -${po.offre.tauxReduction}% → ${discounted} DA (au lieu de ${po.produit.prixP} DA) jusqu'au ${until}`;
      }
      if (language === 'ar') {
        return `${name}${offerLabel}: تخفيض ${po.offre.tauxReduction}%‏ ← ${discounted} دج (عوضًا عن ${po.produit.prixP} دج) حتى ${until}`;
      }
      return `${name}${offerLabel}: -${po.offre.tauxReduction}% → ${discounted} DA (was ${po.produit.prixP} DA) until ${until}`;
    }

    if (po.offre.prixPromo !== null) {
      if (language === 'fr') {
        return `${name}${offerLabel} : ${po.offre.prixPromo} DA (au lieu de ${po.produit.prixP} DA) jusqu'au ${until}`;
      }
      if (language === 'ar') {
        return `${name}${offerLabel}: ${po.offre.prixPromo} دج (عوضًا عن ${po.produit.prixP} دج) حتى ${until}`;
      }
      return `${name}${offerLabel}: ${po.offre.prixPromo} DA (was ${po.produit.prixP} DA) until ${until}`;
    }

    if (language === 'fr')
      return `${name}${offerLabel} : offre active jusqu'au ${until}`;
    if (language === 'ar') return `${name}${offerLabel}: عرض نشط حتى ${until}`;
    return `${name}${offerLabel}: offer active until ${until}`;
  }

  private detectLanguage(lowerMessage: string): 'fr' | 'en' | 'ar' {
    // Arabic script is unambiguous
    if (/[\u0600-\u06FF]/.test(lowerMessage)) {
      return 'ar';
    }

    // French signals — expanded list covering common words in product queries
    const frenchHints = [
      // price / offers
      'prix',
      'coûte',
      'coute',
      'combien',
      'offre',
      'offres',
      'promotion',
      'promotions',
      'promo',
      'réduction',
      'reduction',
      'remise',
      'solde',
      'soldes',
      'rabais',
      // location
      'rayon',
      'allée',
      'allee',
      'où',
      'ou se trouve',
      'où est',
      // availability
      'disponible',
      'disponibles',
      'disponibilité',
      'en stock',
      'rupture',
      'quantité',
      'quantite',
      // attributes
      'catégorie',
      'categorie',
      'fraîche',
      'fraiche',
      'frais',
      'poids',
      'ingrédient',
      'ingredient',
      'composition',
      'note',
      'avis',
      'notation',
      // preference / allergy
      'allergie',
      'allergène',
      'allergene',
      'préférence',
      'preference',
      'régime',
      'regime',
      'alimentaire',
      'sain',
      'santé',
      'sante',
      // common filler
      'produit',
      'produits',
      'je veux',
      'je voudrais',
      'montre',
      'donne',
      'affiche',
      'liste',
      'quel',
      'quelle',
      'quels',
      'quelles',
      'est-ce',
      'puis-je',
      'puis je',
      'vous avez',
      'merci',
      'bonjour',
      'bonsoir',
      'svp',
      "s'il vous plaît",
      'votre',
      'voici',
      'également',
      'egalement',
    ];

    return frenchHints.some((hint) => lowerMessage.includes(hint))
      ? 'fr'
      : 'en';
  }

  // ── Semantic intent detection ───────────────────────────────────────────────
  /**
   * Parses the user message and returns a structured semantic intent:
   * - categories: CategorieProduit values the user wants
   * - labels: PreferenceAlimentaire values the user wants
   * - excludeAllergens: Composants values to exclude (allergy/intolerance)
   * - excludeCategories: CategorieProduit values to exclude
   * - wantsList: true when the user is asking for a list/catalogue
   */
  private detectSemanticIntent(message: string): {
    categories: string[];
    labels: string[];
    excludeAllergens: string[];
    excludeCategories: string[];
    wantsList: boolean;
  } {
    const lower = message.toLowerCase();

    // Detect list intent
    const wantsList =
      /\b(liste|list|show|montre|donne|give|affiche|propose|suggère|suggere|quels sont|what are|أعطني|اعطني|اذكر|اعرض)\b/i.test(
        lower,
      ) || /\b(produits?|articles?|items?)\b/i.test(lower);

    // Split into "want" and "exclude" halves using negation words
    let wantPart = lower;
    let excludePart = '';
    for (const neg of NEGATION_WORDS) {
      const idx = lower.indexOf(neg);
      if (idx !== -1) {
        wantPart = lower.slice(0, idx);
        excludePart = lower.slice(idx);
        break;
      }
    }

    // Helper: find matching enum keys in a map for a given text fragment
    const matchMap = (
      text: string,
      map: Record<string, string[]>,
    ): string[] => {
      const found: string[] = [];
      for (const [enumKey, synonyms] of Object.entries(map)) {
        if (synonyms.some((s) => text.includes(s.toLowerCase()))) {
          found.push(enumKey);
        }
      }
      return found;
    };

    const categories = matchMap(wantPart, CATEGORY_MAP);
    const labels = matchMap(wantPart, LABEL_MAP);
    const excludeAllergens = matchMap(excludePart, ALLERGEN_MAP);
    const excludeCategories = matchMap(excludePart, CATEGORY_MAP);

    // Also check user's own allergen profile keywords in the want part
    // e.g. "je suis allergique au lait" → excludeAllergens += LAIT
    const profileAllergens = matchMap(lower, ALLERGEN_MAP);
    const hasAllergyTrigger = NEGATION_WORDS.some((n) => lower.includes(n));
    if (hasAllergyTrigger) {
      for (const a of profileAllergens) {
        if (!excludeAllergens.includes(a)) excludeAllergens.push(a);
      }
    }

    return {
      categories,
      labels,
      excludeAllergens,
      excludeCategories,
      wantsList,
    };
  }

  /**
   * Fetches products matching the semantic intent, applies allergen/category
   * exclusions, and returns a formatted context block string.
   */
  private async buildSemanticProductList(
    intent: ReturnType<ChatService['detectSemanticIntent']>,
    userAllergies: string[],
  ): Promise<string | null> {
    const { categories, labels, excludeAllergens, excludeCategories } = intent;

    // Merge user's declared allergies with any detected in the message
    const allExcludeAllergens = [
      ...new Set([...userAllergies, ...excludeAllergens]),
    ];

    // Build Prisma where clause
    const where: Record<string, unknown> = {};

    if (categories.length) {
      where['categorie'] = { in: categories };
    }

    if (labels.length) {
      // labelsAlimentaires is an array field — product must contain ALL requested labels
      where['labelsAlimentaires'] = {
        hasSome: labels as PreferenceAlimentaire[],
      };
    }

    if (excludeCategories.length) {
      where['categorie'] = { notIn: excludeCategories };
    }

    const products = await this.prisma.produit.findMany({
      where,
      orderBy: [{ categorie: 'asc' }, { nomProduit: 'asc' }],
      take: 20,
    });

    if (!products.length) return null;

    // Post-filter: remove products containing excluded allergens
    const safe = products.filter((p) => {
      if (!allExcludeAllergens.length) return true;
      const ingredients = (p.ingredients ?? []) as string[];
      return !allExcludeAllergens.some((a) => ingredients.includes(a));
    });

    if (!safe.length) {
      return `SEMANTIC_SEARCH_RESULT: No products found matching the request after allergen filtering.\nExcluded allergens: ${allExcludeAllergens.join(', ')}`;
    }

    // Group by category for a cleaner presentation
    const grouped: Record<string, typeof safe> = {};
    for (const p of safe) {
      const cat = String(p.categorie);
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    }

    const lines: string[] = [
      `SEMANTIC_SEARCH_RESULT: ${safe.length} product(s) found.`,
    ];

    if (allExcludeAllergens.length) {
      lines.push(`Allergens excluded: ${allExcludeAllergens.join(', ')}`);
    }
    if (labels.length) {
      lines.push(`Labels required: ${labels.join(', ')}`);
    }

    for (const [cat, prods] of Object.entries(grouped)) {
      lines.push(`\n[${cat}]`);
      for (const p of prods) {
        const ingredientList = (p.ingredients ?? []) as string[];
        const allergenNote = ingredientList.length
          ? ` | contains: ${ingredientList.join(', ')}`
          : '';
        const labelNote = p.labelsAlimentaires?.length
          ? ` | labels: ${p.labelsAlimentaires.join(', ')}`
          : '';
        lines.push(
          `  - ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite} | rayon=${p.rayon}${allergenNote}${labelNote}`,
        );
      }
    }

    if (safe.length === 20) {
      lines.push(
        '\n(showing first 20 results — ask to narrow down by label, allergen, or price)',
      );
    }

    return lines.join('\n');
  }

  /**
   * Returns true when the user asks for products that are SAFE given their allergies
   * (i.e. "show me products I can eat", "products without my allergens", etc.)
   */
  private isAllergyProfileMatchRequest(lower: string): boolean {
    const allergyTriggers = [
      // ── English ─────────────────────────────────────────────────────────────
      // "match" variants
      'match my allerg', // match my allergy/allergies/allergens
      'matching my allerg',
      'that match my allerg',
      'which match my allerg',
      'suit my allerg',
      'suiting my allerg',
      'suitable for my allerg',
      'that suit my allerg',
      'fit my allerg',
      'fitting my allerg',
      // "safe" variants
      'safe for my allerg',
      'safe for me', // "products safe for me"
      'safe given my allerg',
      'safe with my allerg',
      'allergen-free for me',
      'allergen free for me',
      'free of my allergen',
      'free from my allergen',
      // "can eat / consume / have / buy" variants
      'products i can eat',
      'products i can have',
      'products i can consume',
      'products i can use',
      'products i can buy',
      'can i eat', // "what can i eat"
      'what can i eat',
      'what can i have',
      'what can i consume',
      'what can i buy',
      'i can safely eat',
      'i can safely consume',
      'ok for my allerg',
      'okay for my allerg',
      // "according to / based on / given" variants
      'according to my allerg',
      'based on my allerg',
      'given my allerg',
      'considering my allerg',
      'given that i am allergic',
      'given that i have allerg',
      'taking into account my allerg',
      // "avoid / without" variants
      'without my allergen',
      'no allergen',
      'avoid my allergen',
      'excluding my allergen',
      'exclude my allergen',
      // "show / give / list" + allergy profile
      'show me products for my allerg',
      'give me products for my allerg',
      'list products for my allerg',
      'find products for my allerg',
      'recommend products for my allerg',
      'suggest products for my allerg',
      'products for my allerg',
      'products for someone with my allerg',
      'products for people with my allerg',
      // "intolerance" variants (often used interchangeably)
      'match my intolerance',
      'suit my intolerance',
      'safe for my intolerance',
      'given my intolerance',
      'based on my intolerance',
      'products for my intolerance',
      'i am intolerant',
      "i'm intolerant",
      'i have intolerance',
      // "profile" reference
      'based on my profile',
      'according to my profile',
      'match my profile',
      'suit my profile',

      // ── French ──────────────────────────────────────────────────────────────
      // "selon / d'après / en fonction de"
      'selon mes allergi',
      "d'après mes allergi",
      'en fonction de mes allergi',
      'en tenant compte de mes allergi',
      'compte tenu de mes allergi',
      // "adaptés / conviennent / compatibles"
      'adaptés à mes allergi',
      'adaptes a mes allergi',
      'adaptée à mes allergi',
      'adaptee a mes allergi',
      'conviennent à mes allergi',
      'conviennent a mes allergi',
      'compatible avec mes allergi',
      'compatibles avec mes allergi',
      'correspondant à mes allergi',
      'correspondant a mes allergi',
      // "sans / sans mes / sans mes allergènes"
      'sans mes allergi',
      'sans allergène',
      'sans allergene',
      'sans mes allergène',
      'sans mes allergene',
      'sans contenir mes allergi',
      // "je peux manger / consommer / prendre / acheter"
      'produits que je peux manger',
      'produits que je peux consommer',
      'produits que je peux prendre',
      'produits que je peux acheter',
      'produits que je peux utiliser',
      'que je peux manger',
      'que je peux consommer',
      'ce que je peux manger',
      'ce que je peux consommer',
      'ce que je peux prendre',
      'ce qui me convient',
      'ce qui est bon pour moi',
      "qu'est-ce que je peux manger",
      "qu'est ce que je peux manger",
      // "pour mes allergies / selon mon profil"
      'produits pour mes allergi',
      'produits adaptés à mes allergi',
      'produits adaptes a mes allergi',
      'produits sans mes allergi',
      'produits compatibles avec mes allergi',
      'selon mon profil allergi',
      'en fonction de mon profil',
      'selon mon profil',
      'adaptés à mon profil',
      'adaptes a mon profil',
      // "intolérance" variants
      'selon mes intolér',
      'selon mes intolera',
      'adaptés à mon intolér',
      'adaptes a mon intolera',
      'sans mes intolér',
      'produits pour mes intolér',
      'produits pour mon intolér',
      // "je suis allergique" → produits safe
      'produits malgré mon allergi',
      'produits malgré mes allergi',
      'produits en dépit de mes allergi',
      'produits en depit de mes allergi',

      // ── Arabic (MSA + Algerian Darija) ───────────────────────────────────────
      // "تناسب / مناسب / ملائم"
      'تناسب حساسيتي',
      'تناسب مع حساسيتي',
      'تناسبني رغم حساسيتي',
      'مناسبة لحساسيتي',
      'مناسبة لي',
      'ملائمة لحساسيتي',
      'ملائمة لي',
      'تلائم حساسيتي',
      // "آمنة / لا تضر"
      'آمنة لحساسيتي',
      'آمنة بالنسبة لحساسيتي',
      'لا تضر بحساسيتي',
      'لا تحتوي على ما يسبب حساسيتي',
      // "بدون / خالية من"
      'بدون مواد حساسيتي',
      'بدون مسببات حساسيتي',
      'خالية من مسببات حساسيتي',
      'خالية من حساسيتي',
      'لا تحتوي على حساسيتي',
      // "لحساسيتي / حسب حساسيتي"
      'منتجات لحساسيتي',
      'منتجات حسب حساسيتي',
      'منتجات وفق حساسيتي',
      'منتجات تناسب حساسيتي',
      'منتجات مناسبة لحساسيتي',
      'منتجات آمنة لحساسيتي',
      // "أقدر / أستطيع / يمكنني"
      'أقدر ناكلها',
      'أقدر آكلها',
      'أقدر نأكلها',
      'يمكنني أكلها',
      'يمكنني تناولها',
      'أستطيع أكلها',
      'أستطيع تناولها',
      'نقدر ناكلوها', // Darija plural
      'ما عندهاش حساسيتي',
      'ما فيهاش حساسيتي',
      // "حسب ملفي / وفق ملفي"
      'حسب ملفي',
      'وفق ملفي',
      'حسب حساسيتي المسجلة',
      'وفق حساسيتي المسجلة',
      'حسب بياناتي',
      // Darija informal
      'ناكلها بدون مشكل',
      'ما تضرنيش',
      'ما تضرنيش من الحساسية',
      'حساسيتي', // catch-all: any message with this word is likely profile-related
    ];
    return allergyTriggers.some((t) => lower.includes(t));
  }

  /**
   * Returns true when the user asks for products that match their dietary preferences
   * (e.g. "products matching my preferences", "what suits my diet", etc.)
   */
  private isPreferenceMatchRequest(lower: string): boolean {
    const prefTriggers = [
      // ── English ─────────────────────────────────────────────────────────────
      // "match" variants
      'match my preference',
      'match my pref',
      'matching my preference',
      'matching my pref',
      'that match my preference',
      'which match my preference',
      'matches my preference',
      // "suit" variants
      'suit my preference',
      'suit my diet',
      'suit my dietary',
      'suiting my preference',
      'suitable for my preference',
      'suitable for my diet',
      'that suit my preference',
      'that suit my diet',
      // "fit" variants
      'fit my preference',
      'fit my diet',
      'fitting my preference',
      'fitting my diet',
      // "based on / according to / given"
      'based on my preference',
      'based on my diet',
      'based on my dietary',
      'according to my preference',
      'according to my diet',
      'given my preference',
      'given my dietary',
      'considering my preference',
      'taking into account my preference',
      // "for my"
      'for my preference',
      'for my diet',
      'for my dietary',
      'products for my diet',
      'products for my preference',
      'products for my lifestyle',
      // "my dietary preference"
      'my dietary preference',
      'my dietary need',
      'my dietary requirement',
      'my food preference',
      'my eating preference',
      'my diet preference',
      // "aligned / consistent / in line with"
      'aligned with my preference',
      'consistent with my preference',
      'in line with my preference',
      'in line with my diet',
      // "show / give / list"
      'show me products for my preference',
      'give me products for my preference',
      'list products for my preference',
      'find products for my preference',
      'recommend products based on my preference',
      'suggest products based on my preference',
      // "what i can eat" variants (preference-flavoured, not allergy-flavoured)
      'what i usually eat',
      'what i like to eat',
      'products i prefer',
      'products i like',
      // "profile" reference
      'match my profile',
      'according to my profile',
      'based on my profile',
      'suit my profile',

      // ── French ──────────────────────────────────────────────────────────────
      // "selon"
      'selon mes préférence',
      'selon mes preference',
      'selon mes préférences',
      'selon mes preferences',
      'selon mon régime',
      'selon mon regime',
      'selon mes habitudes',
      "d'après mes préférence",
      "d'apres mes preference",
      "d'après mes habitudes alimentaires",
      // "en fonction de"
      'en fonction de mes préférence',
      'en fonction de mes preference',
      'en fonction de mon régime',
      'en fonction de mon regime',
      'en fonction de mes habitudes',
      'en fonction de mon alimentation',
      // "adaptés"
      'adaptés à mes préférence',
      'adaptes a mes preference',
      'adaptés à mon régime',
      'adaptes a mon regime',
      'adaptés à mes habitudes',
      'adaptes a mes habitudes',
      'adaptés à mon alimentation',
      // "conviennent"
      'conviennent à mes préférence',
      'conviennent a mes preference',
      'conviennent à mon régime',
      'conviennent a mon regime',
      'conviennent à mes habitudes',
      // "correspondant"
      'correspondant à mes préférence',
      'correspondant a mes preference',
      'correspondant à mon régime',
      'correspondant a mon regime',
      // "pour mes / pour mon"
      'pour mes préférence',
      'pour mes preference',
      'pour mon régime',
      'pour mon regime',
      'pour mes habitudes',
      'pour mon alimentation',
      // "produits pour"
      'produits pour mes préférence',
      'produits pour mes preference',
      'produits pour mon régime',
      'produits pour mon regime',
      'produits selon mes préférence',
      'produits selon mes preference',
      'produits adaptés à mes préférence',
      'produits adaptes a mes preference',
      'produits compatibles avec mes préférence',
      'produits compatibles avec mon régime',
      // "mon alimentation / mon profil alimentaire"
      'mon alimentation',
      'mon profil alimentaire',
      'mes habitudes alimentaires',
      'mes préférences alimentaires',
      'mes preferences alimentaires',
      // "profil"
      'selon mon profil',
      'adaptés à mon profil',
      'adaptes a mon profil',
      'correspondant à mon profil',
      'en fonction de mon profil',

      // ── Arabic (MSA + Algerian Darija) ───────────────────────────────────────
      // "تناسب / مناسب / ملائم"
      'تناسب تفضيلاتي',
      'تناسب مع تفضيلاتي',
      'تناسب نظامي الغذائي',
      'مناسبة لتفضيلاتي',
      'مناسبة لنظامي',
      'مناسبة لي حسب تفضيلاتي',
      'ملائمة لتفضيلاتي',
      'ملائمة لنظامي',
      // "حسب / وفق"
      'حسب تفضيلاتي',
      'وفق تفضيلاتي',
      'حسب نظامي الغذائي',
      'وفق نظامي الغذائي',
      'حسب عاداتي الغذائية',
      'وفق عاداتي الغذائية',
      'حسب ما أفضل',
      'حسب ما أحب',
      // "منتجات"
      'منتجات تناسبني',
      'منتجات تناسب تفضيلاتي',
      'منتجات تناسب نظامي',
      'منتجات حسب تفضيلاتي',
      'منتجات وفق تفضيلاتي',
      'منتجات حسب نظامي',
      'منتجات وفق نظامي',
      'منتجات مناسبة لي',
      'منتجات مناسبة لتفضيلاتي',
      // "تفضيلاتي الغذائية"
      'تفضيلاتي الغذائية',
      'نظامي الغذائي',
      'عاداتي الغذائية',
      // Darija
      'حسب ذوقي',
      'يناسبني',
      'تناسبني',
      'يعجبني',
      'على حسب تفضيلي',
      'على حسب نظامي',
      // "ملفي"
      'حسب ملفي',
      'وفق ملفي',
      'تفضيلاتي المسجلة',
    ];
    return prefTriggers.some((t) => lower.includes(t));
  }

  /**
   * Fetches products that are safe for the user's declared allergies:
   * products whose `ingredients` array has NO overlap with the user's allergy list.
   */
  private async buildAllergyProfileMatchList(
    userAllergies: string[],
    language: 'fr' | 'en' | 'ar',
  ): Promise<string> {
    if (!userAllergies.length) {
      if (language === 'fr')
        return 'Votre profil ne contient aucune allergie enregistrée. Tous les produits vous sont accessibles !';
      if (language === 'ar')
        return 'لا توجد حساسيات مسجلة في ملفك الشخصي. جميع المنتجات متاحة لك!';
      return 'No allergies are recorded in your profile. All products are available for you!';
    }

    const allProducts = await this.prisma.produit.findMany({
      orderBy: [{ categorie: 'asc' }, { nomProduit: 'asc' }],
      take: 200,
    });

    const safe = allProducts.filter((p) => {
      const ingredients = (p.ingredients ?? []) as string[];
      return !userAllergies.some((a) => ingredients.includes(a));
    });

    if (!safe.length) {
      if (language === 'fr')
        return `Aucun produit totalement exempt de vos allergènes (${userAllergies.join(', ')}) n'a été trouvé.`;
      if (language === 'ar')
        return `لم يُعثر على منتجات خالية تماماً من مسببات حساسيتك (${userAllergies.join('، ')}).`;
      return `No products completely free of your allergens (${userAllergies.join(', ')}) were found.`;
    }

    // Group by category
    const grouped: Record<string, typeof safe> = {};
    for (const p of safe) {
      const cat = String(p.categorie);
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    }

    const lines: string[] = [];
    for (const [cat, prods] of Object.entries(grouped)) {
      lines.push(`[${cat}]`);
      for (const p of prods.slice(0, 5)) {
        lines.push(
          `  - ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite} | rayon=${p.rayon}`,
        );
      }
      if (prods.length > 5)
        lines.push(`  ... and ${prods.length - 5} more in this category`);
    }

    return (
      `ALLERGY_SAFE_PRODUCTS (excluded allergens: ${userAllergies.join(', ')}) — ${safe.length} product(s) found:\n` +
      lines.join('\n')
    );
  }

  /**
   * Fetches products whose `labelsAlimentaires` overlap with the user's
   * `preferencesAlimentaires` — i.e. products that match the user's diet.
   */
  private async buildPreferenceMatchList(
    userPreferences: string[],
    language: 'fr' | 'en' | 'ar',
  ): Promise<string> {
    if (!userPreferences.length) {
      if (language === 'fr')
        return 'Votre profil ne contient aucune préférence alimentaire enregistrée.';
      if (language === 'ar')
        return 'لا توجد تفضيلات غذائية مسجلة في ملفك الشخصي.';
      return 'No dietary preferences are recorded in your profile.';
    }

    const matched = await this.prisma.produit.findMany({
      where: {
        labelsAlimentaires: {
          hasSome: userPreferences as PreferenceAlimentaire[],
        },
      },
      orderBy: [{ categorie: 'asc' }, { nomProduit: 'asc' }],
      take: 100,
    });

    if (!matched.length) {
      if (language === 'fr')
        return `Aucun produit correspondant à vos préférences (${userPreferences.join(', ')}) n'a été trouvé.`;
      if (language === 'ar')
        return `لم يُعثر على منتجات تطابق تفضيلاتك (${userPreferences.join('، ')}).`;
      return `No products matching your preferences (${userPreferences.join(', ')}) were found.`;
    }

    // Group by category
    const grouped: Record<string, typeof matched> = {};
    for (const p of matched) {
      const cat = String(p.categorie);
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    }

    const lines: string[] = [];
    for (const [cat, prods] of Object.entries(grouped)) {
      lines.push(`[${cat}]`);
      for (const p of prods.slice(0, 5)) {
        const labelNote = p.labelsAlimentaires?.length
          ? ` | labels: ${p.labelsAlimentaires.join(', ')}`
          : '';
        lines.push(
          `  - ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite} | rayon=${p.rayon}${labelNote}`,
        );
      }
      if (prods.length > 5)
        lines.push(`  ... and ${prods.length - 5} more in this category`);
    }

    return (
      `PREFERENCE_MATCHED_PRODUCTS (user preferences: ${userPreferences.join(', ')}) — ${matched.length} product(s) found:\n` +
      lines.join('\n')
    );
  }

  private isAbout7anouty(lower: string) {
    return (
      // App name
      lower.includes('7anouty') ||
      lower.includes('hanouty') ||
      lower.includes('7anouthy') ||
      lower.includes('el hanout') ||
      // "what is it" / who are you
      lower.includes("what's 7anouty") ||
      lower.includes('what is 7anouty') ||
      lower.includes('who are you') ||
      lower.includes('qui es-tu') ||
      lower.includes('qui êtes-vous') ||
      lower.includes('qui etes-vous') ||
      lower.includes('من أنت') ||
      lower.includes('من انت') ||
      // "how does it work"
      lower.includes('how does 7anouty work') ||
      lower.includes('how does it work') ||
      lower.includes('comment fonctionne') ||
      lower.includes('comment ca marche') ||
      lower.includes('comment ça marche') ||
      lower.includes('كيف يعمل') ||
      lower.includes('كيف تشتغل') ||
      // "tell me about" / "explain"
      lower.includes('tell me about the app') ||
      lower.includes('explain the app') ||
      lower.includes('about this app') ||
      lower.includes('parle-moi de') ||
      lower.includes('présente-toi') ||
      lower.includes('presente-toi') ||
      lower.includes("c'est quoi") ||
      lower.includes("c'est quoi") ||
      lower.includes('عرّف نفسك') ||
      lower.includes('عرف نفسك') ||
      lower.includes('ما هو هذا') ||
      lower.includes('واش هو') || // Darija "what is this"
      lower.includes('شنو هو') // Darija
    );
  }

  /**
   * Returns true when the message is pure chitchat with no product/store intent.
   * Strategy: the message has NO product-related signal at all — no known
   * product keywords, no price/stock/rayon/offer question words, and it
   * matches at least one conversational pattern.
   */
  private isChitchat(message: string): boolean {
    const lower = message.toLowerCase().trim();

    // If the message contains any product-query signal, it is NOT chitchat.
    const semanticIntent = this.detectSemanticIntent(lower);
    const hasSemanticIntent =
      semanticIntent.categories.length > 0 ||
      semanticIntent.labels.length > 0 ||
      semanticIntent.excludeAllergens.length > 0 ||
      semanticIntent.excludeCategories.length > 0;

    const hasProductSignal =
      hasSemanticIntent ||
      this.isAllergyProfileMatchRequest(lower) ||
      this.isPreferenceMatchRequest(lower) ||
      this.translateKeywords(lower).length > 0 ||
      this.isPriceQuestion(lower) ||
      this.isStockQuestion(lower) ||
      this.isRayonQuestion(lower) ||
      this.isOfferQuestion(lower) ||
      this.isIngredientsQuestion(lower) ||
      this.isAllergyQuestion(lower) ||
      this.isLabelsQuestion(lower) ||
      this.isRatingQuestion(lower) ||
      this.isWeightQuestion(lower) ||
      this.isHealthQuestion(lower) ||
      this.isFreshnessQuestion(lower) ||
      this.isCategoryQuestion(lower);

    if (hasProductSignal) return false;

    // Positive chitchat signals — greetings, feelings, small talk
    const chitchatPatterns = [
      // greetings
      /^(hi|hello|hey|salut|bonjour|bonsoir|salam|السلام|مرحبا|أهلا|coucou|yoo+|yo)/i,
      // farewells
      /(bye|goodbye|au revoir|bonne journée|bonne nuit|à bientôt|ciao|مع السلامة|وداعا)/i,
      // how are you
      /(how are you|comment (ça|ca) va|comment tu vas|ça va|ca va|كيف حالك|كيفك|labas|la ?bas)/i,
      // thank you
      /(thank(s| you)|merci|شكرا|يسلمو|بارك الله)/i,
      // compliments / feelings
      /(good (morning|afternoon|evening|night)|bonne (matinée|après-midi|soirée)|صباح الخير|مساء الخير)/i,
      // jokes / fun
      /(joke|blague|نكتة|funny|haha|lol|mdr|ptdr)/i,
      // general small talk
      /(nice|cool|super|génial|parfait|great|awesome|amazing|pas mal|sympa)/i,
      // questions about the bot itself (not about 7anouty the app)
      /(what('s| is) your name|comment tu t'appelles|tu t'appelles comment|ما اسمك)/i,
      // boredom / mood
      /(bored|ennui|je m'ennuie|باش راك|واش راك|kifkif)/i,
      // English slang & informal
      /^(gimme|gimmie|wassgud|wasgud|wassup|wazzup|wsg|wyd|hmu|lmk|ngl|imo|idk|omg|bruh|bro|sis|fam|yo+|yoo+|ayy|aye)/i,
      /(what'?s (good|up|new|popping|poppin|crackin|going on)|what up|wha?sup|how'?s it going|how'?s everything|how'?s life)/i,
      /(you'?re (great|awesome|the best|amazing|cool)|you (rock|slap)|this is (fire|lit|bussin))/i,
      /(lmaooo*|lmfao|rofl|hahaha+|hehehe+|lol+|kek|xd)/i,
      /\b(nah|nope|yep|yup|yeah|yah|ya|bet|facts|no cap|fr fr|frfr|gotcha|got ya|valid|ong)\b/i,
      /(i'?m (bored|good|fine|great|tired|hungry|happy|sad|stressed)|feeling (good|bad|meh|down|up))/i,
      /(help me out|just (checking|asking|curious)|random question|quick question)/i,
      // French slang
      /(jsp|jpp|ptdr|wsh|wesh|wallah|inshallah|c'est chaud|c'est cool|trop bien|trop bon|grave|chelou|zarbi|ouf|relou)/i,
      /(ça (roule|déchire|claque|gère)|c'est (ouf|dingue|stylé|nickel|top|nul)|t'es (ouf|stylé|cool|sympa))/i,
      /(ouais|nan|p'tain|putain|mince|zut)/i,
      // Algerian Darija slang
      /(wesh|wesh rak|ki rak|labas|la bas|lbes|win rak|wakha|yallah|yala|mashi|maeshi|bzaf|chwiya|bezzaf|behi|mliha|mlih|khir)/i,
      /(rani|daba|aha|ahh|oho|hhh+|ntiya|nta|nti)/i,
      /(بصح|واخا|راك|راني|كيفاش|وقتاش|فين راك|شحال|باهي|مليح|مزيان|يلاه|يالله|ولله|واللاه|الله يسلمك|بسلامة|يسلمو)/i,
    ];

    // A very short message (≤ 3 words) with no product signal is almost
    // certainly chitchat (e.g. "ok", "thanks", "haha", "wow")
    const wordCount = lower.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 3 && !hasProductSignal) return true;

    return chitchatPatterns.some((p) => p.test(lower));
  }

  private isOfferQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('offer') ||
      lowerMessage.includes('offers') ||
      lowerMessage.includes('deal') ||
      lowerMessage.includes('deals') ||
      lowerMessage.includes('discount') ||
      lowerMessage.includes('discounts') ||
      lowerMessage.includes('sale') ||
      lowerMessage.includes('on sale') ||
      lowerMessage.includes('special') ||
      lowerMessage.includes('promotion') ||
      lowerMessage.includes('promotions') ||
      lowerMessage.includes('promo') ||
      lowerMessage.includes('promos') ||
      lowerMessage.includes('reduced') ||
      lowerMessage.includes('cheaper') ||
      lowerMessage.includes('bargain') ||
      lowerMessage.includes('bargains') ||
      lowerMessage.includes('clearance') ||
      lowerMessage.includes('savings') ||
      lowerMessage.includes('flash sale') ||
      lowerMessage.includes("what's on sale") ||
      lowerMessage.includes('any deals') ||
      lowerMessage.includes('any offers') ||
      lowerMessage.includes('current deals') ||
      lowerMessage.includes('current offers') ||
      lowerMessage.includes('active offers') ||
      lowerMessage.includes('active deals') ||
      // French
      lowerMessage.includes('offre') ||
      lowerMessage.includes('offres') ||
      lowerMessage.includes('promotion') ||
      lowerMessage.includes('promotions') ||
      lowerMessage.includes('promo') ||
      lowerMessage.includes('réduction') ||
      lowerMessage.includes('reduction') ||
      lowerMessage.includes('réductions') ||
      lowerMessage.includes('reductions') ||
      lowerMessage.includes('solde') ||
      lowerMessage.includes('soldes') ||
      lowerMessage.includes('remise') ||
      lowerMessage.includes('remises') ||
      lowerMessage.includes('rabais') ||
      lowerMessage.includes('prix réduit') ||
      lowerMessage.includes('prix reduit') ||
      lowerMessage.includes('en promo') ||
      lowerMessage.includes('en promotion') ||
      lowerMessage.includes('offre spéciale') ||
      lowerMessage.includes('offre speciale') ||
      lowerMessage.includes('bonne affaire') ||
      lowerMessage.includes('bonnes affaires') ||
      lowerMessage.includes('moins cher') ||
      lowerMessage.includes('moins chère') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('عرض') ||
      lowerMessage.includes('عروض') ||
      lowerMessage.includes('تخفيض') ||
      lowerMessage.includes('تخفيضات') ||
      lowerMessage.includes('خصم') ||
      lowerMessage.includes('خصومات') ||
      lowerMessage.includes('تنزيل') ||
      lowerMessage.includes('تنزيلات') ||
      lowerMessage.includes('ترقية') ||
      lowerMessage.includes('ترويج') ||
      lowerMessage.includes('سعر مخفض') ||
      lowerMessage.includes('سعر مخفوض') ||
      lowerMessage.includes('بروموسيون') ||
      lowerMessage.includes('برومو') ||
      lowerMessage.includes('صفقة') ||
      lowerMessage.includes('صفقات') ||
      lowerMessage.includes('تسولد') || // Darija "solde"
      lowerMessage.includes('فرصة') ||
      lowerMessage.includes('فرص')
    );
  }

  private isPriceQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('price') ||
      lowerMessage.includes('prices') ||
      lowerMessage.includes('cost') ||
      lowerMessage.includes('costs') ||
      lowerMessage.includes('how much') ||
      lowerMessage.includes('how much is') ||
      lowerMessage.includes('how much does') ||
      lowerMessage.includes('how much are') ||
      lowerMessage.includes('what does it cost') ||
      lowerMessage.includes('what is the price') ||
      lowerMessage.includes("what's the price") ||
      lowerMessage.includes('whats the price') ||
      lowerMessage.includes('worth') ||
      lowerMessage.includes('expensive') ||
      lowerMessage.includes('cheap') ||
      lowerMessage.includes('cheapest') ||
      lowerMessage.includes('pricey') ||
      lowerMessage.includes('affordable') ||
      lowerMessage.includes('tariff') ||
      // French
      lowerMessage.includes('prix') ||
      lowerMessage.includes('coûte') ||
      lowerMessage.includes('coute') ||
      lowerMessage.includes('coûtent') ||
      lowerMessage.includes('coutent') ||
      lowerMessage.includes('combien') ||
      lowerMessage.includes('combien coûte') ||
      lowerMessage.includes('combien ca coute') ||
      lowerMessage.includes('combien ça coûte') ||
      lowerMessage.includes('quel est le prix') ||
      lowerMessage.includes("c'est combien") ||
      lowerMessage.includes("c'est combien") ||
      lowerMessage.includes('tarif') ||
      lowerMessage.includes('tarifs') ||
      lowerMessage.includes('montant') ||
      lowerMessage.includes('valeur') ||
      lowerMessage.includes('coût') ||
      lowerMessage.includes('cout') ||
      lowerMessage.includes('cher') ||
      lowerMessage.includes('chère') ||
      lowerMessage.includes('pas cher') ||
      lowerMessage.includes('abordable') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('سعر') ||
      lowerMessage.includes('الثمن') ||
      lowerMessage.includes('ثمن') ||
      lowerMessage.includes('كم يكلف') ||
      lowerMessage.includes('بكم') ||
      lowerMessage.includes('بقداش') || // Darija
      lowerMessage.includes('قداش') || // Darija
      lowerMessage.includes('بكاش') || // Darija variant
      lowerMessage.includes('شحال') || // Darija "how much"
      lowerMessage.includes('شحال كيكوستي') || // Darija
      lowerMessage.includes('كم سعر') ||
      lowerMessage.includes('ما هو السعر') ||
      lowerMessage.includes('كم ثمنه') ||
      lowerMessage.includes('بكم يباع') ||
      lowerMessage.includes('غالي') ||
      lowerMessage.includes('رخيص') ||
      lowerMessage.includes('دينار') ||
      lowerMessage.includes('دج')
    );
  }

  private isRayonQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('rayon') ||
      lowerMessage.includes('aisle') ||
      lowerMessage.includes('aisles') ||
      lowerMessage.includes('where can i find') ||
      lowerMessage.includes('where is') ||
      lowerMessage.includes('where are') ||
      lowerMessage.includes('located') ||
      lowerMessage.includes('location') ||
      lowerMessage.includes('section') ||
      lowerMessage.includes('shelf') ||
      lowerMessage.includes('shelves') ||
      lowerMessage.includes('which aisle') ||
      lowerMessage.includes('what aisle') ||
      lowerMessage.includes('in which section') ||
      lowerMessage.includes('in what section') ||
      lowerMessage.includes('where do i find') ||
      lowerMessage.includes('where to find') ||
      lowerMessage.includes('find it') ||
      lowerMessage.includes('find them') ||
      lowerMessage.includes('where to look') ||
      // French
      lowerMessage.includes('rayon') ||
      lowerMessage.includes('rayons') ||
      lowerMessage.includes('allée') ||
      lowerMessage.includes('allee') ||
      lowerMessage.includes('allées') ||
      lowerMessage.includes('allees') ||
      lowerMessage.includes('où est') ||
      lowerMessage.includes('ou est') ||
      lowerMessage.includes('où sont') ||
      lowerMessage.includes('ou sont') ||
      lowerMessage.includes('où se trouve') ||
      lowerMessage.includes('ou se trouve') ||
      lowerMessage.includes('où le trouver') ||
      lowerMessage.includes('ou le trouver') ||
      lowerMessage.includes('où puis-je trouver') ||
      lowerMessage.includes('ou puis-je trouver') ||
      lowerMessage.includes('quel rayon') ||
      lowerMessage.includes('dans quel rayon') ||
      lowerMessage.includes('quelle section') ||
      lowerMessage.includes('quelle allée') ||
      lowerMessage.includes('quelle allee') ||
      lowerMessage.includes('localisation') ||
      lowerMessage.includes('emplacement') ||
      lowerMessage.includes('rangée') ||
      lowerMessage.includes('rangee') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('رف') ||
      lowerMessage.includes('الرف') ||
      lowerMessage.includes('أين يوجد') ||
      lowerMessage.includes('اين يوجد') ||
      lowerMessage.includes('أين هو') ||
      lowerMessage.includes('اين هو') ||
      lowerMessage.includes('وين') || // Darija "where"
      lowerMessage.includes('وين نلقاه') ||
      lowerMessage.includes('وين نجده') ||
      lowerMessage.includes('في أي قسم') ||
      lowerMessage.includes('في اي قسم') ||
      lowerMessage.includes('في أي رف') ||
      lowerMessage.includes('في اي رف') ||
      lowerMessage.includes('قسم') ||
      lowerMessage.includes('الممر') ||
      lowerMessage.includes('ممر')
    );
  }

  private isCategoryQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('category') ||
      lowerMessage.includes('categories') ||
      lowerMessage.includes('type of product') ||
      lowerMessage.includes('kind of product') ||
      lowerMessage.includes('what type') ||
      lowerMessage.includes('what kind') ||
      lowerMessage.includes('product type') ||
      lowerMessage.includes('which category') ||
      lowerMessage.includes('what category') ||
      lowerMessage.includes('belongs to') ||
      lowerMessage.includes('classified as') ||
      lowerMessage.includes('product class') ||
      // French
      lowerMessage.includes('categorie') ||
      lowerMessage.includes('catégorie') ||
      lowerMessage.includes('categories') ||
      lowerMessage.includes('catégories') ||
      lowerMessage.includes('type de produit') ||
      lowerMessage.includes('quel type') ||
      lowerMessage.includes('quelle catégorie') ||
      lowerMessage.includes('quelle categorie') ||
      lowerMessage.includes('appartient à') ||
      lowerMessage.includes('appartient a') ||
      lowerMessage.includes('classé dans') ||
      lowerMessage.includes('classe dans') ||
      lowerMessage.includes('famille de produit') ||
      lowerMessage.includes('gamme') ||
      // Arabic
      lowerMessage.includes('فئة') ||
      lowerMessage.includes('تصنيف') ||
      lowerMessage.includes('نوع المنتج') ||
      lowerMessage.includes('أي نوع') ||
      lowerMessage.includes('من أي فئة') ||
      lowerMessage.includes('من اي فئة') ||
      lowerMessage.includes('ضمن أي فئة') ||
      lowerMessage.includes('ضمن اي فئة') ||
      lowerMessage.includes('قسم المنتج') ||
      lowerMessage.includes('صنف')
    );
  }

  private isStockQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('available') ||
      lowerMessage.includes('availability') ||
      lowerMessage.includes('in stock') ||
      lowerMessage.includes('out of stock') ||
      lowerMessage.includes('stock') ||
      lowerMessage.includes('in store') ||
      lowerMessage.includes('do you have') ||
      lowerMessage.includes('do you sell') ||
      lowerMessage.includes('do you carry') ||
      lowerMessage.includes('is there any') ||
      lowerMessage.includes('is it available') ||
      lowerMessage.includes('are they available') ||
      lowerMessage.includes('how many left') ||
      lowerMessage.includes('how many in stock') ||
      lowerMessage.includes('quantity') ||
      lowerMessage.includes('quantities') ||
      lowerMessage.includes('left in stock') ||
      lowerMessage.includes('still have') ||
      lowerMessage.includes('still in stock') ||
      lowerMessage.includes('run out') ||
      lowerMessage.includes('sold out') ||
      lowerMessage.includes('units left') ||
      lowerMessage.includes('units remaining') ||
      // French
      lowerMessage.includes('disponible') ||
      lowerMessage.includes('disponibles') ||
      lowerMessage.includes('disponibilité') ||
      lowerMessage.includes('disponibilite') ||
      lowerMessage.includes('en stock') ||
      lowerMessage.includes('en rayon') ||
      lowerMessage.includes('rupture') ||
      lowerMessage.includes('rupture de stock') ||
      lowerMessage.includes('vous avez') ||
      lowerMessage.includes('vous vendez') ||
      lowerMessage.includes('il y en a') ||
      lowerMessage.includes('combien en reste') ||
      lowerMessage.includes('combien reste') ||
      lowerMessage.includes('quantité') ||
      lowerMessage.includes('quantite') ||
      lowerMessage.includes('quantités') ||
      lowerMessage.includes('quantites') ||
      lowerMessage.includes('reste-t-il') ||
      lowerMessage.includes('reste t il') ||
      lowerMessage.includes('épuisé') ||
      lowerMessage.includes('epuise') ||
      lowerMessage.includes('encore disponible') ||
      lowerMessage.includes('toujours disponible') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('متوفر') ||
      lowerMessage.includes('متوفرة') ||
      lowerMessage.includes('موجود') ||
      lowerMessage.includes('موجودة') ||
      lowerMessage.includes('توافر') ||
      lowerMessage.includes('مخزون') ||
      lowerMessage.includes('كمية') ||
      lowerMessage.includes('كميات') ||
      lowerMessage.includes('هل يوجد') ||
      lowerMessage.includes('هل عندكم') ||
      lowerMessage.includes('عندكم') || // Darija "do you have"
      lowerMessage.includes('عندهم') ||
      lowerMessage.includes('كاين') || // Darija "there is"
      lowerMessage.includes('كاينة') ||
      lowerMessage.includes('ما كاينش') || // Darija "not available"
      lowerMessage.includes('نفذ') ||
      lowerMessage.includes('نفذت') ||
      lowerMessage.includes('انتهى') ||
      lowerMessage.includes('نقص') ||
      lowerMessage.includes('باقي') || // Darija "remaining"
      lowerMessage.includes('باقية') ||
      lowerMessage.includes('كم تبقى') ||
      lowerMessage.includes('هل لا يزال')
    );
  }

  private isWeightQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('weight') ||
      lowerMessage.includes('weigh') ||
      lowerMessage.includes('weighs') ||
      lowerMessage.includes('how heavy') ||
      lowerMessage.includes('how light') ||
      lowerMessage.includes('grams') ||
      lowerMessage.includes('kilograms') ||
      lowerMessage.includes(' kg') ||
      lowerMessage.includes(' g ') ||
      lowerMessage.includes(' gr ') ||
      lowerMessage.includes('pounds') ||
      lowerMessage.includes('ounces') ||
      lowerMessage.includes('net weight') ||
      lowerMessage.includes('gross weight') ||
      lowerMessage.includes('serving size') ||
      lowerMessage.includes('portion size') ||
      // French
      lowerMessage.includes('poids') ||
      lowerMessage.includes('peser') ||
      lowerMessage.includes('pèse') ||
      lowerMessage.includes('pese') ||
      lowerMessage.includes('gramme') ||
      lowerMessage.includes('grammes') ||
      lowerMessage.includes('kilogramme') ||
      lowerMessage.includes('kilogrammes') ||
      lowerMessage.includes('contenance') ||
      lowerMessage.includes('grammage') ||
      lowerMessage.includes('quantité nette') ||
      lowerMessage.includes('quantite nette') ||
      lowerMessage.includes('portion') ||
      // Arabic
      lowerMessage.includes('وزن') ||
      lowerMessage.includes('الوزن') ||
      lowerMessage.includes('يزن') ||
      lowerMessage.includes('كم وزنه') ||
      lowerMessage.includes('غرام') ||
      lowerMessage.includes('غراما') ||
      lowerMessage.includes('كيلو') ||
      lowerMessage.includes('كيلوغرام') ||
      lowerMessage.includes('حجم الحصة') ||
      lowerMessage.includes('وزن صافي') ||
      lowerMessage.includes('شحال وزنه') || // Darija
      lowerMessage.includes('وازن') // Darija variant
    );
  }

  private isRatingQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('rating') ||
      lowerMessage.includes('ratings') ||
      lowerMessage.includes('rate') ||
      lowerMessage.includes('rated') ||
      lowerMessage.includes('score') ||
      lowerMessage.includes('review') ||
      lowerMessage.includes('reviews') ||
      lowerMessage.includes('stars') ||
      lowerMessage.includes('out of 5') ||
      lowerMessage.includes('out of 10') ||
      lowerMessage.includes('how good') ||
      lowerMessage.includes('how is it rated') ||
      lowerMessage.includes('people think') ||
      lowerMessage.includes('customers say') ||
      lowerMessage.includes('customer rating') ||
      lowerMessage.includes('user rating') ||
      lowerMessage.includes('feedback') ||
      lowerMessage.includes('opinion') ||
      lowerMessage.includes('opinions') ||
      // French
      lowerMessage.includes('note') ||
      lowerMessage.includes('notes') ||
      lowerMessage.includes('avis') ||
      lowerMessage.includes('notation') ||
      lowerMessage.includes('évaluation') ||
      lowerMessage.includes('evaluation') ||
      lowerMessage.includes('étoile') ||
      lowerMessage.includes('etoile') ||
      lowerMessage.includes('étoiles') ||
      lowerMessage.includes('etoiles') ||
      lowerMessage.includes('commentaire') ||
      lowerMessage.includes('commentaires') ||
      lowerMessage.includes('avis client') ||
      lowerMessage.includes('bien noté') ||
      lowerMessage.includes('bien note') ||
      lowerMessage.includes('quelle note') ||
      lowerMessage.includes('score') ||
      lowerMessage.includes('opinion') ||
      lowerMessage.includes('opinions') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('تقييم') ||
      lowerMessage.includes('تقييمات') ||
      lowerMessage.includes('تقييم المنتج') ||
      lowerMessage.includes('نجمة') ||
      lowerMessage.includes('نجوم') ||
      lowerMessage.includes('مراجعة') ||
      lowerMessage.includes('مراجعات') ||
      lowerMessage.includes('رأي') ||
      lowerMessage.includes('آراء') ||
      lowerMessage.includes('كيف تقيّم') ||
      lowerMessage.includes('كيف يقيّمونه') ||
      lowerMessage.includes('درجة') ||
      lowerMessage.includes('كم نقطة') ||
      lowerMessage.includes('شحال التقييم') || // Darija
      lowerMessage.includes('واش مزيان') || // Darija "is it good"
      lowerMessage.includes('واش كويس') // Darija
    );
  }

  private isLabelsQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('label') ||
      lowerMessage.includes('labels') ||
      lowerMessage.includes('food label') ||
      lowerMessage.includes('dietary label') ||
      lowerMessage.includes('certified') ||
      lowerMessage.includes('certification') ||
      lowerMessage.includes('gluten') ||
      lowerMessage.includes('gluten-free') ||
      lowerMessage.includes('gluten free') ||
      lowerMessage.includes('halal') ||
      lowerMessage.includes('vegan') ||
      lowerMessage.includes('vegetarian') ||
      lowerMessage.includes('organic') ||
      lowerMessage.includes('bio') ||
      lowerMessage.includes('plant-based') ||
      lowerMessage.includes('plant based') ||
      lowerMessage.includes('dairy-free') ||
      lowerMessage.includes('dairy free') ||
      lowerMessage.includes('nut-free') ||
      lowerMessage.includes('nut free') ||
      lowerMessage.includes('no artificial') ||
      lowerMessage.includes('no additives') ||
      lowerMessage.includes('additive-free') ||
      lowerMessage.includes('preservative') ||
      lowerMessage.includes('natural') ||
      lowerMessage.includes('non-gmo') ||
      lowerMessage.includes('non gmo') ||
      lowerMessage.includes('kosher') ||
      // French
      lowerMessage.includes('label') ||
      lowerMessage.includes('labels') ||
      lowerMessage.includes('alimentaire') ||
      lowerMessage.includes('alimentaires') ||
      lowerMessage.includes('certifié') ||
      lowerMessage.includes('certifie') ||
      lowerMessage.includes('certification') ||
      lowerMessage.includes('sans gluten') ||
      lowerMessage.includes('halal') ||
      lowerMessage.includes('vegan') ||
      lowerMessage.includes('végétarien') ||
      lowerMessage.includes('vegetarien') ||
      lowerMessage.includes('végétalien') ||
      lowerMessage.includes('vegetalien') ||
      lowerMessage.includes('biologique') ||
      lowerMessage.includes('bio') ||
      lowerMessage.includes('sans arôme') ||
      lowerMessage.includes('sans arome') ||
      lowerMessage.includes('sans colorant') ||
      lowerMessage.includes('sans additif') ||
      lowerMessage.includes('naturel') ||
      lowerMessage.includes('naturels') ||
      lowerMessage.includes('naturelle') ||
      lowerMessage.includes('naturelles') ||
      lowerMessage.includes('sans conservateur') ||
      lowerMessage.includes('sans ogm') ||
      lowerMessage.includes('équitable') ||
      lowerMessage.includes('equitable') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('ملصق') ||
      lowerMessage.includes('ملصقات') ||
      lowerMessage.includes('تصنيف غذائي') ||
      lowerMessage.includes('حلال') ||
      lowerMessage.includes('عضوي') ||
      lowerMessage.includes('بيو') ||
      lowerMessage.includes('نباتي') ||
      lowerMessage.includes('بدون غلوتين') ||
      lowerMessage.includes('خالي من الغلوتين') ||
      lowerMessage.includes('بدون نكهات') ||
      lowerMessage.includes('بدون ملونات') ||
      lowerMessage.includes('طبيعي') ||
      lowerMessage.includes('طبيعية') ||
      lowerMessage.includes('شهادة') ||
      lowerMessage.includes('معتمد')
    );
  }

  private isIngredientsQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('ingredient') ||
      lowerMessage.includes('ingredients') ||
      lowerMessage.includes('composition') ||
      lowerMessage.includes('contains') ||
      lowerMessage.includes('contain') ||
      lowerMessage.includes('made of') ||
      lowerMessage.includes('made from') ||
      lowerMessage.includes('made with') ||
      lowerMessage.includes('what is in') ||
      lowerMessage.includes("what's in") ||
      lowerMessage.includes('whats in') ||
      lowerMessage.includes('what does it contain') ||
      lowerMessage.includes('components') ||
      lowerMessage.includes('formula') ||
      lowerMessage.includes('recipe') ||
      lowerMessage.includes('constituent') ||
      lowerMessage.includes('contents') ||
      lowerMessage.includes('nutritional') ||
      lowerMessage.includes('nutrition') ||
      lowerMessage.includes('nutrient') ||
      lowerMessage.includes('nutrients') ||
      // French
      lowerMessage.includes('ingrédient') ||
      lowerMessage.includes('ingredient') ||
      lowerMessage.includes('ingrédients') ||
      lowerMessage.includes('ingredients') ||
      lowerMessage.includes('composition') ||
      lowerMessage.includes('contenu') ||
      lowerMessage.includes('contient') ||
      lowerMessage.includes('que contient') ||
      lowerMessage.includes('composé de') ||
      lowerMessage.includes('compose de') ||
      lowerMessage.includes('fait à base de') ||
      lowerMessage.includes('fait a base de') ||
      lowerMessage.includes('à base de') ||
      lowerMessage.includes('a base de') ||
      lowerMessage.includes('contenu nutritionnel') ||
      lowerMessage.includes('valeur nutritive') ||
      lowerMessage.includes('valeur nutritionnelle') ||
      lowerMessage.includes('nutriment') ||
      lowerMessage.includes('nutriments') ||
      lowerMessage.includes('composant') ||
      lowerMessage.includes('composants') ||
      lowerMessage.includes('formule') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('مكونات') ||
      lowerMessage.includes('المكونات') ||
      lowerMessage.includes('مكون') ||
      lowerMessage.includes('تركيبة') ||
      lowerMessage.includes('تركيب') ||
      lowerMessage.includes('ماذا يحتوي') ||
      lowerMessage.includes('ما الذي يحتوي') ||
      lowerMessage.includes('يحتوي على') ||
      lowerMessage.includes('مصنوع من') ||
      lowerMessage.includes('يتكون من') ||
      lowerMessage.includes('محتويات') ||
      lowerMessage.includes('وصفة') ||
      lowerMessage.includes('قيمة غذائية') ||
      lowerMessage.includes('معلومات غذائية') ||
      lowerMessage.includes('فيه شنو') || // Darija "what is in it"
      lowerMessage.includes('فيه واش') || // Darija
      lowerMessage.includes('مدير فيه') || // Darija "what is put in it"
      lowerMessage.includes('علاش مصنوع') // Darija "what is it made of"
    );
  }

  private isAllergyQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('allergy') ||
      lowerMessage.includes('allergies') ||
      lowerMessage.includes('allergen') ||
      lowerMessage.includes('allergens') ||
      lowerMessage.includes('allergic') ||
      lowerMessage.includes('allergic to') ||
      lowerMessage.includes('am i allergic') ||
      lowerMessage.includes('intolerance') ||
      lowerMessage.includes('intolerances') ||
      lowerMessage.includes('intolerant') ||
      lowerMessage.includes('intolerant to') ||
      lowerMessage.includes('lactose') ||
      lowerMessage.includes('lactose intolerant') ||
      lowerMessage.includes('gluten intolerant') ||
      lowerMessage.includes('nut allergy') ||
      lowerMessage.includes('peanut') ||
      lowerMessage.includes('reaction') ||
      lowerMessage.includes('safe for me') ||
      lowerMessage.includes('can i eat') ||
      lowerMessage.includes('can i have') ||
      // French
      lowerMessage.includes('allergie') ||
      lowerMessage.includes('allergies') ||
      lowerMessage.includes('allergène') ||
      lowerMessage.includes('allergene') ||
      lowerMessage.includes('allergènes') ||
      lowerMessage.includes('allergenes') ||
      lowerMessage.includes('allergique') ||
      lowerMessage.includes('intolérance') ||
      lowerMessage.includes('intolerance') ||
      lowerMessage.includes('intolérant') ||
      lowerMessage.includes('intolerant') ||
      lowerMessage.includes('réaction allergique') ||
      lowerMessage.includes('reaction allergique') ||
      lowerMessage.includes('risque allergène') ||
      lowerMessage.includes('risque allergene') ||
      lowerMessage.includes('puis-je manger') ||
      lowerMessage.includes('puis je manger') ||
      lowerMessage.includes('je peux manger') ||
      lowerMessage.includes('est-ce que je peux manger') ||
      lowerMessage.includes('convient à un allergique') ||
      lowerMessage.includes('convient a un allergique') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('حساسية') ||
      lowerMessage.includes('الحساسية') ||
      lowerMessage.includes('حساسيتي') ||
      lowerMessage.includes('مسبب حساسية') ||
      lowerMessage.includes('مسببات الحساسية') ||
      lowerMessage.includes('لاكتوز') ||
      lowerMessage.includes('تحسس') ||
      lowerMessage.includes('رد فعل تحسسي') ||
      lowerMessage.includes('هل يسبب حساسية') ||
      lowerMessage.includes('آمن بالنسبة لي') ||
      lowerMessage.includes('يضر') || // "does it harm"
      lowerMessage.includes('يضرني') ||
      lowerMessage.includes('تضرني') ||
      lowerMessage.includes('تأثر') ||
      lowerMessage.includes('عندي حساسية') || // Darija "I have allergy"
      lowerMessage.includes('عندي حساسية من') || // Darija
      lowerMessage.includes('قادر ناكله') || // Darija "can I eat it"
      lowerMessage.includes('نقدر ناكله') || // Darija
      lowerMessage.includes('نقدر نشربه') // Darija "can I drink it"
    );
  }

  private isHealthQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('healthy') ||
      lowerMessage.includes('health') ||
      lowerMessage.includes('good for health') ||
      lowerMessage.includes('good for me') ||
      lowerMessage.includes('good for you') ||
      lowerMessage.includes('nutritious') ||
      lowerMessage.includes('nutrition') ||
      lowerMessage.includes('nutritional') ||
      lowerMessage.includes('wholesome') ||
      lowerMessage.includes('diet-friendly') ||
      lowerMessage.includes('diet friendly') ||
      lowerMessage.includes('low fat') ||
      lowerMessage.includes('low-fat') ||
      lowerMessage.includes('low sugar') ||
      lowerMessage.includes('low-sugar') ||
      lowerMessage.includes('low calorie') ||
      lowerMessage.includes('low-calorie') ||
      lowerMessage.includes('low sodium') ||
      lowerMessage.includes('high protein') ||
      lowerMessage.includes('high fiber') ||
      lowerMessage.includes('high fibre') ||
      lowerMessage.includes('sugar free') ||
      lowerMessage.includes('sugar-free') ||
      lowerMessage.includes('fat free') ||
      lowerMessage.includes('fat-free') ||
      lowerMessage.includes('calorie') ||
      lowerMessage.includes('calories') ||
      lowerMessage.includes('carbs') ||
      lowerMessage.includes('protein') ||
      lowerMessage.includes('proteins') ||
      lowerMessage.includes('vitamins') ||
      lowerMessage.includes('minerals') ||
      lowerMessage.includes('antioxidant') ||
      lowerMessage.includes('omega') ||
      // French
      lowerMessage.includes('sain') ||
      lowerMessage.includes('saine') ||
      lowerMessage.includes('sains') ||
      lowerMessage.includes('saines') ||
      lowerMessage.includes('santé') ||
      lowerMessage.includes('sante') ||
      lowerMessage.includes('bon pour la santé') ||
      lowerMessage.includes('bon pour la sante') ||
      lowerMessage.includes('nutritif') ||
      lowerMessage.includes('nutritive') ||
      lowerMessage.includes('nourrissant') ||
      lowerMessage.includes('diététique') ||
      lowerMessage.includes('dietetique') ||
      lowerMessage.includes('faible en gras') ||
      lowerMessage.includes('peu de sucre') ||
      lowerMessage.includes('sans sucre') ||
      lowerMessage.includes('sans gras') ||
      lowerMessage.includes('calories') ||
      lowerMessage.includes('calorie') ||
      lowerMessage.includes('glucide') ||
      lowerMessage.includes('glucides') ||
      lowerMessage.includes('lipide') ||
      lowerMessage.includes('lipides') ||
      lowerMessage.includes('protéine') ||
      lowerMessage.includes('proteine') ||
      lowerMessage.includes('protéines') ||
      lowerMessage.includes('proteines') ||
      lowerMessage.includes('fibre') ||
      lowerMessage.includes('fibres') ||
      lowerMessage.includes('vitamine') ||
      lowerMessage.includes('vitamines') ||
      lowerMessage.includes('minéral') ||
      lowerMessage.includes('mineral') ||
      lowerMessage.includes('équilibré') ||
      lowerMessage.includes('equilibre') ||
      lowerMessage.includes('bon pour le corps') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('صحي') ||
      lowerMessage.includes('صحية') ||
      lowerMessage.includes('الصحة') ||
      lowerMessage.includes('صحة') ||
      lowerMessage.includes('مفيد للصحة') ||
      lowerMessage.includes('جيد للصحة') ||
      lowerMessage.includes('غذائي') ||
      lowerMessage.includes('غذائية') ||
      lowerMessage.includes('مغذٍ') ||
      lowerMessage.includes('مغذية') ||
      lowerMessage.includes('سعرات') ||
      lowerMessage.includes('سعرات حرارية') ||
      lowerMessage.includes('دهون') ||
      lowerMessage.includes('بروتين') ||
      lowerMessage.includes('بروتينات') ||
      lowerMessage.includes('كربوهيدرات') ||
      lowerMessage.includes('ألياف') ||
      lowerMessage.includes('فيتامين') ||
      lowerMessage.includes('معدن') ||
      lowerMessage.includes('منخفض السعرات') ||
      lowerMessage.includes('قليل الدسم') ||
      lowerMessage.includes('بدون سكر') ||
      lowerMessage.includes('مفيد') ||
      lowerMessage.includes('ضار') || // "is it harmful"
      lowerMessage.includes('مضر') ||
      lowerMessage.includes('مزيان للصحة') || // Darija "good for health"
      lowerMessage.includes('مزيان لجسمك') || // Darija
      lowerMessage.includes('كالوري') // Darija "calorie"
    );
  }

  private isFreshnessQuestion(lowerMessage: string) {
    return (
      // English
      lowerMessage.includes('fresh') ||
      lowerMessage.includes('freshness') ||
      lowerMessage.includes('freshly') ||
      lowerMessage.includes('expiry') ||
      lowerMessage.includes('expiration') ||
      lowerMessage.includes('expire') ||
      lowerMessage.includes('expires') ||
      lowerMessage.includes('expired') ||
      lowerMessage.includes('expiry date') ||
      lowerMessage.includes('expiration date') ||
      lowerMessage.includes('best before') ||
      lowerMessage.includes('use by') ||
      lowerMessage.includes('sell by') ||
      lowerMessage.includes('shelf life') ||
      lowerMessage.includes('still good') ||
      lowerMessage.includes('still fresh') ||
      lowerMessage.includes('gone bad') ||
      lowerMessage.includes('spoiled') ||
      lowerMessage.includes('how long does it last') ||
      lowerMessage.includes('storage') ||
      // French
      lowerMessage.includes('frais') ||
      lowerMessage.includes('fraîche') ||
      lowerMessage.includes('fraiche') ||
      lowerMessage.includes('fraîcheur') ||
      lowerMessage.includes('fraicheur') ||
      lowerMessage.includes('fraîchement') ||
      lowerMessage.includes('fraichement') ||
      lowerMessage.includes("date d'expiration") ||
      lowerMessage.includes("date d'expiration") ||
      lowerMessage.includes("date d'expiry") ||
      lowerMessage.includes('date limite') ||
      lowerMessage.includes('dlc') || // date limite de consommation
      lowerMessage.includes('dluo') || // date limite d'utilisation optimale
      lowerMessage.includes('périmé') ||
      lowerMessage.includes('perime') ||
      lowerMessage.includes('périmée') ||
      lowerMessage.includes('perimee') ||
      lowerMessage.includes('encore bon') ||
      lowerMessage.includes('encore bonne') ||
      lowerMessage.includes('encore frais') ||
      lowerMessage.includes('conservation') ||
      lowerMessage.includes('durée de vie') ||
      lowerMessage.includes('duree de vie') ||
      lowerMessage.includes('meilleur avant') ||
      lowerMessage.includes('à consommer avant') ||
      lowerMessage.includes('a consommer avant') ||
      // Arabic (MSA + Darija)
      lowerMessage.includes('طازج') ||
      lowerMessage.includes('طازجة') ||
      lowerMessage.includes('طزاجة') ||
      lowerMessage.includes('نضارة') ||
      lowerMessage.includes('صالح') ||
      lowerMessage.includes('صالحة') ||
      lowerMessage.includes('تاريخ الانتهاء') ||
      lowerMessage.includes('تاريخ الصلاحية') ||
      lowerMessage.includes('صلاحية') ||
      lowerMessage.includes('منتهي الصلاحية') ||
      lowerMessage.includes('انتهت صلاحيته') ||
      lowerMessage.includes('هل لا يزال صالحاً') ||
      lowerMessage.includes('فاسد') ||
      lowerMessage.includes('فاسدة') ||
      lowerMessage.includes('كم يدوم') ||
      lowerMessage.includes('طاري') || // Darija "fresh"
      lowerMessage.includes('طارية') || // Darija
      lowerMessage.includes('ما سلاش') || // Darija "is it expired"
      lowerMessage.includes('الصلاحية') ||
      lowerMessage.includes('تخزين')
    );
  }

  private isFollowUpQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('it') ||
      lowerMessage.includes('this') ||
      lowerMessage.includes('that') ||
      lowerMessage.includes('its') ||
      this.extractOrdinalSelection(lowerMessage) !== null ||
      this.isPriceQuestion(lowerMessage) ||
      this.isRayonQuestion(lowerMessage) ||
      this.isCategoryQuestion(lowerMessage) ||
      this.isStockQuestion(lowerMessage) ||
      this.isWeightQuestion(lowerMessage) ||
      this.isRatingQuestion(lowerMessage) ||
      this.isLabelsQuestion(lowerMessage) ||
      this.isIngredientsQuestion(lowerMessage) ||
      this.isAllergyQuestion(lowerMessage) ||
      this.isHealthQuestion(lowerMessage) ||
      this.isFreshnessQuestion(lowerMessage)
    );
  }

  private shouldUseDeterministicFallback(message: string) {
    const lowerMessage = message.toLowerCase();

    // Profile-based list requests always go through the deterministic path
    if (this.isAllergyProfileMatchRequest(lowerMessage)) return true;
    if (this.isPreferenceMatchRequest(lowerMessage)) return true;

    // Only bypass LLM if the message ALSO contains a product-like keyword
    const hasProductHint = this.translateKeywords(lowerMessage).length > 0;
    if (!hasProductHint) return false;
    return (
      this.isOfferQuestion(lowerMessage) ||
      this.isPriceQuestion(lowerMessage) ||
      this.isRayonQuestion(lowerMessage) ||
      this.isCategoryQuestion(lowerMessage) ||
      this.isStockQuestion(lowerMessage) ||
      this.isWeightQuestion(lowerMessage) ||
      this.isRatingQuestion(lowerMessage) ||
      this.isLabelsQuestion(lowerMessage) ||
      this.isIngredientsQuestion(lowerMessage) ||
      this.isAllergyQuestion(lowerMessage) ||
      this.isHealthQuestion(lowerMessage) ||
      this.isFreshnessQuestion(lowerMessage)
    );
  }

  private cleanReply(reply: string) {
    return reply
      .split('\nUSER:')[0]
      .split('\nUtilisateur:')[0]
      .split('\nASSISTANT:')[0]
      .trim();
  }

  private async buildContext(
    userId: string,
    message: string,
    rawMessage?: string,
    lastAssistantReply?: string,
  ) {
    const parts: string[] = [];
    const lower = message.toLowerCase();
    const rawLower = (rawMessage ?? message).toLowerCase();
    const now = new Date();

    // ── 1. CLIENT PROFILE ────────────────────────────────────────────────────
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (user?.client) {
      const c = user.client;
      const allergies = c.allergies ?? [];
      const prefs = c.preferencesAlimentaires ?? [];

      // Always include core profile
      const profileLines = [
        `- Name: ${user.prenom} ${user.nom}`,
        `- Allergies: ${allergies.length ? allergies.join(', ') : 'None'}`,
        `- Dietary preferences: ${prefs.length ? prefs.join(', ') : 'None'}`,
      ];

      // Include loyalty data when relevant
      const asksAboutPoints =
        rawLower.includes('point') ||
        rawLower.includes('points') ||
        rawLower.includes('solde') ||
        rawLower.includes('balance') ||
        rawLower.includes('fidélité') ||
        rawLower.includes('fidelite') ||
        rawLower.includes('loyalty') ||
        rawLower.includes('reward') ||
        rawLower.includes('récompense');

      if (asksAboutPoints) {
        profileLines.push(`- Loyalty points: ${c.points}`);
        profileLines.push(`- Account balance: ${c.solde} DA`);

        // Recent points transactions
        const txns = await this.prisma.pointsTransaction.findMany({
          where: { idClient: c.idClient },
          orderBy: { createdAt: 'desc' },
          take: 5,
        });
        if (txns.length) {
          const txnLines = txns.map(
            (t) =>
              `  [${t.type}] ${t.points > 0 ? '+' : ''}${t.points} pts → balance: ${t.balanceAfter} (${t.createdAt.toISOString().slice(0, 10)})`,
          );
          profileLines.push(
            `- Recent point transactions:\n${txnLines.join('\n')}`,
          );
        }

        // Active loyalty rewards the client can redeem
        const rewards = await this.prisma.fideliteReward.findMany({
          where: {
            isActive: true,
            OR: [{ validTo: null }, { validTo: { gte: now } }],
          },
          orderBy: { pointsCost: 'asc' },
          take: 5,
        });
        if (rewards.length) {
          const rewardLines = rewards.map(
            (r) =>
              `  - ${r.titre}: ${r.pointsCost} pts → ${r.discountPercent}% discount` +
              (r.validTo
                ? ` (valid until ${r.validTo.toISOString().slice(0, 10)})`
                : ''),
          );
          profileLines.push(`- Available rewards:\n${rewardLines.join('\n')}`);
        }
      }

      parts.push(`CLIENT PROFILE:\n${profileLines.join('\n')}`);
    }

    // ── Early exit for 7anouty meta-questions ────────────────────────────────
    if (this.isAbout7anouty(lower)) {
      return parts.join('\n\n');
    }

    // ── 1b. ALLERGY-SAFE PRODUCT LIST ────────────────────────────────────────
    // Triggered when user asks "give me products that match my allergies"
    // (i.e. products they CAN safely consume given their recorded allergies)
    const userAllergies = (user?.client?.allergies ?? []) as string[];

    if (this.isAllergyProfileMatchRequest(rawLower)) {
      const language = this.detectLanguage(rawLower);
      const result = await this.buildAllergyProfileMatchList(
        userAllergies,
        language,
      );
      parts.push(result);
      return parts.join('\n\n');
    }

    // ── 1c. PREFERENCE-MATCHED PRODUCT LIST ──────────────────────────────────
    // Triggered when user asks "give me products that match my preferences"
    if (this.isPreferenceMatchRequest(rawLower)) {
      const language = this.detectLanguage(rawLower);
      const userPreferences = (user?.client?.preferencesAlimentaires ??
        []) as string[];
      const result = await this.buildPreferenceMatchList(
        userPreferences,
        language,
      );
      parts.push(result);
      return parts.join('\n\n');
    }

    // ── 2. "SHOW ALL PRODUCTS" ───────────────────────────────────────────────
    const wantsAll = WANTS_ALL_TRIGGERS.some((t) =>
      lower.includes(t.toLowerCase()),
    );

    if (wantsAll) {
      const total = await this.prisma.produit.count();
      const sample = await this.prisma.produit.findMany({
        take: 6,
        orderBy: { nomProduit: 'asc' },
      });
      if (sample.length) {
        parts.push(
          `PRODUCTS SUMMARY:\n` +
            `- Total products: ${total}\n` +
            `- Sample products:\n` +
            sample
              .map(
                (p) =>
                  `  - ${p.nomProduit} | ${p.prixP} DA | stock=${p.quantite} | rayon=${p.rayon} | status=${p.instock}`,
              )
              .join('\n'),
        );
      }
      return parts.join('\n\n');
    }

    // ── 3a. SEMANTIC INTENT (category / label / allergen list queries) ─────────
    // This runs BEFORE keyword search. If the user asks for a category or
    // requests exclusion by allergen/label, we do a proper DB query instead
    // of falling back to name-token matching which would miss everything.
    const searchText = rawMessage ?? message;
    const semanticIntent = this.detectSemanticIntent(searchText);
    const hasSemanticIntent =
      semanticIntent.categories.length > 0 ||
      semanticIntent.labels.length > 0 ||
      semanticIntent.excludeAllergens.length > 0 ||
      semanticIntent.excludeCategories.length > 0;

    if (hasSemanticIntent) {
      const semanticResult = await this.buildSemanticProductList(
        semanticIntent,
        userAllergies,
      );
      if (semanticResult) {
        parts.push(semanticResult);
        // Semantic result is self-contained — skip keyword search below
        // but still fetch offers if the user asked for them.
      }
    }

    // ── 3b. PRODUCT SEARCH & FULL DETAIL INJECTION ───────────────────────────
    // Resolve search text: prefer the raw user message, but if it yields
    // no keywords (e.g. user said just "b" or "that one"), fall back to
    // the last assistant reply which likely named the products in question.
    // Skip if semantic intent already produced results.
    if (!hasSemanticIntent) {
      const keywords = this.translateKeywords(searchText);
      const fallbackText = lastAssistantReply ?? '';
      const fallbackKeywords = fallbackText
        ? this.translateKeywords(fallbackText)
        : [];

      // Determine whether this looks like a follow-up with no product anchor
      const isShortFollowUp =
        searchText.trim().split(/\s+/).length <= 3 &&
        this.isFollowUpQuestion(searchText.toLowerCase());

      if (keywords.length || (isShortFollowUp && fallbackKeywords.length)) {
        // If the user message alone has product keywords, search it directly.
        // Otherwise mine the last assistant reply for the product being discussed.
        let products = keywords.length
          ? await this.findProductsByText(searchText)
          : [];

        if (!products.length && isShortFollowUp && fallbackKeywords.length) {
          products = await this.findProductsByText(fallbackText);
        }

        if (products.length) {
          // Build a rich per-product block covering every question type
          const productBlocks = products.map((p) => {
            const lines: string[] = [`PRODUCT: ${p.nomProduit}`];

            // Price & stock (price, rayon, stock, weight questions)
            lines.push(`  price: ${p.prixP} DA`);
            lines.push(`  stock_quantity: ${p.quantite}`);
            lines.push(`  stock_status: ${p.instock}`);
            lines.push(`  aisle (rayon): ${p.rayon}`);
            lines.push(`  weight: ${p.poids > 0 ? `${p.poids} kg` : 'N/A'}`);

            // Category & event (category questions, seasonal)
            lines.push(`  category: ${p.categorie}`);
            lines.push(`  event: ${p.evenement}`);

            // Rating (rating questions)
            lines.push(
              `  rating: ${p.noteGenerale > 0 ? `${p.noteGenerale}/5 (${p.nombreAvis} reviews)` : 'No rating yet'}`,
            );

            // Nutrition (health questions)
            const hasNutrition =
              p.glucides > 0 || p.lipides > 0 || p.proteins > 0;
            if (hasNutrition) {
              lines.push(
                `  nutrition (per 100g): carbs=${p.glucides}g | fat=${p.lipides}g | protein=${p.proteins}g`,
              );
            } else {
              lines.push(`  nutrition: not available`);
            }

            // Ingredients & allergens (ingredients / allergy / label questions)
            const ingredients = p.ingredients ?? [];
            lines.push(
              `  ingredients: ${ingredients.length ? ingredients.join(', ') : 'not listed'}`,
            );
            const labels = p.labelsAlimentaires ?? [];
            lines.push(
              `  food_labels: ${labels.length ? labels.join(', ') : 'none'}`,
            );

            // User allergy cross-check (allergy questions)
            if (user?.client) {
              const userAllergies = user.client.allergies ?? [];
              const matches = userAllergies.filter((a) =>
                ingredients.includes(a),
              );
              if (matches.length) {
                lines.push(
                  `  ⚠ ALLERGEN ALERT for this user: ${matches.join(', ')}`,
                );
              } else {
                lines.push(
                  `  allergen_check: no match with user's declared allergies`,
                );
              }
            }

            return lines.join('\n');
          });

          parts.push(`MATCHING PRODUCTS:\n${productBlocks.join('\n\n')}`);

          // Also fetch active offers for matched products
          const productIds = products.map((p) => p.idProduit);
          const productOffers = await this.prisma.produitOffre.findMany({
            where: {
              idProduit: { in: productIds },
              offre: {
                dateDebut: { lte: now },
                dateFin: { gte: now },
              },
            },
            include: { produit: true, offre: true },
          });

          if (productOffers.length) {
            const offerLines = productOffers.map(
              (po) => `  - ${this.formatOfferLine(po, 'en')}`,
            );
            parts.push(
              `ACTIVE OFFERS ON THESE PRODUCTS:\n${offerLines.join('\n')}`,
            );
          } else {
            parts.push(`ACTIVE OFFERS ON THESE PRODUCTS:\nNone currently.`);
          }
        }
      } // end if (keywords.length || ...)
    } // end if (!hasSemanticIntent)

    // ── 4. GENERAL OFFERS (when user asks about promos broadly) ──────────────
    const asksForOffers =
      rawLower.includes('offer') ||
      rawLower.includes('offers') ||
      rawLower.includes('promo') ||
      rawLower.includes('promotion') ||
      rawLower.includes('promotions') ||
      rawLower.includes('offre') ||
      rawLower.includes('offres');

    if (asksForOffers) {
      const activeOffers = await this.prisma.produitOffre.findMany({
        where: {
          offre: {
            dateDebut: { lte: now },
            dateFin: { gte: now },
          },
        },
        include: { produit: true, offre: true },
        take: 8,
      });

      if (activeOffers.length) {
        parts.push(
          `ALL ACTIVE STORE OFFERS:\n` +
            activeOffers
              .map((po) => `  - ${this.formatOfferLine(po, 'en')}`)
              .join('\n'),
        );
      } else {
        parts.push(`ALL ACTIVE STORE OFFERS:\nNo active offers right now.`);
      }
    }

    // ── 5. PURCHASE HISTORY (when user asks about their orders / history) ────
    const asksHistory =
      rawLower.includes('history') ||
      rawLower.includes('historique') ||
      rawLower.includes('commande') ||
      rawLower.includes('order') ||
      rawLower.includes('orders') ||
      rawLower.includes('achat') ||
      rawLower.includes('achats') ||
      rawLower.includes('past') ||
      rawLower.includes('previous');

    if (asksHistory && user?.client) {
      const recentPaniers = await this.prisma.panier.findMany({
        where: { idClient: user.client.idClient, status: 'PAID' },
        orderBy: { dateCreation: 'desc' },
        take: 5,
        include: {
          produitPaniers: { include: { produit: true } },
          recuPaniers: { include: { recu: true } },
        },
      });

      if (recentPaniers.length) {
        const historyLines = recentPaniers.map((pan) => {
          const items = pan.produitPaniers
            .map(
              (pp) =>
                `${pp.produit.nomProduit} x${pp.qte} @ ${pp.prixUnitaire} DA`,
            )
            .join(', ');
          const total =
            pan.recuPaniers?.recu?.prix_total ??
            pan.finalPrice ??
            pan.poidsTotale;
          return `  [${pan.dateCreation.toISOString().slice(0, 10)}] Total: ${total} DA | Items: ${items}`;
        });
        parts.push(`RECENT PURCHASE HISTORY:\n${historyLines.join('\n')}`);
      } else {
        parts.push(`RECENT PURCHASE HISTORY:\nNo completed orders found.`);
      }
    }

    // ── 6. SHOPPING LISTS ────────────────────────────────────────────────────
    const asksLists =
      rawLower.includes('list') ||
      rawLower.includes('liste') ||
      rawLower.includes('shopping list') ||
      rawLower.includes("liste d'achats");

    if (asksLists && user?.client) {
      const clientLists = await this.prisma.clientListAchats.findMany({
        where: { idClient: user.client.idClient },
        include: {
          listAchats: { include: { produits: true } },
        },
        take: 5,
      });

      if (clientLists.length) {
        const listLines = clientLists.map((cl) => {
          const productNames = cl.listAchats.produits
            .map((p) => p.nomProduit)
            .join(', ');
          return `  - "${cl.listAchats.nameList}": ${productNames || 'empty'}`;
        });
        parts.push(`SHOPPING LISTS:\n${listLines.join('\n')}`);
      } else {
        parts.push(`SHOPPING LISTS:\nNo shopping lists found.`);
      }
    }

    // ── 7. RECOMMENDATIONS ───────────────────────────────────────────────────
    const asksReco =
      rawLower.includes('recommend') ||
      rawLower.includes('recommand') ||
      rawLower.includes('suggestion') ||
      rawLower.includes('suggest') ||
      rawLower.includes('pour moi') ||
      rawLower.includes('for me');

    if (asksReco && user?.client) {
      const latestReco = await this.prisma.recommandation.findFirst({
        where: { idClient: user.client.idClient },
        orderBy: { dateGeneration: 'desc' },
        include: {
          recommandationProduits: { include: { produit: true } },
        },
      });

      if (latestReco?.recommandationProduits.length) {
        const recoLines = latestReco.recommandationProduits.map(
          (rp) =>
            `  - ${rp.produit.nomProduit} | ${rp.produit.prixP} DA | stock=${rp.produit.quantite}`,
        );
        parts.push(
          `PERSONALISED RECOMMENDATIONS (generated ${latestReco.dateGeneration.toISOString().slice(0, 10)}):\n` +
            recoLines.join('\n'),
        );
      }
    }

    // ── 8. ACTIVE CART / PANIER ──────────────────────────────────────────────
    const asksCart =
      rawLower.includes('panier') ||
      rawLower.includes('cart') ||
      rawLower.includes('basket') ||
      rawLower.includes('caddie');

    if (asksCart && user?.client) {
      const activePanier = await this.prisma.panier.findFirst({
        where: { idClient: user.client.idClient, status: 'ACTIVE' },
        include: {
          produitPaniers: { include: { produit: true } },
        },
        orderBy: { dateCreation: 'desc' },
      });

      if (activePanier) {
        const cartItems = activePanier.produitPaniers.map(
          (pp) =>
            `  - ${pp.produit.nomProduit} x${pp.qte} @ ${pp.prixUnitaire} DA`,
        );
        const cartTotal = activePanier.finalPrice ?? activePanier.poidsTotale;
        parts.push(
          `ACTIVE CART:\n` +
            `  Total: ${cartTotal} DA\n` +
            (cartItems.length ? cartItems.join('\n') : '  (empty)'),
        );
      } else {
        parts.push(`ACTIVE CART:\nNo active cart found.`);
      }
    }

    return parts.join('\n\n');
  }
}
