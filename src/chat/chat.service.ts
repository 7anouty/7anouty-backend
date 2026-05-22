import {
  ForbiddenException,
  Injectable,
  Logger,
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
          // Skip question/navigation words that are not product names
          ![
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
      take: 4,
    });

    const systemPrompt = this.loadSystemPrompt();
    const recentConversation = history
      .slice(-4)
      .map((message) => `${message.role}: ${message.content}`)
      .join('\n');

    const context = await this.buildContext(
      userId,
      `${recentConversation}\nuser: ${dto.message}`,
    );

    const runtimeGuard = `
Use the provided store context when available.
If a product is listed in context, use its real price, stock, rayon, and offer information.
If information is missing from context, say only that this specific information is not available.
Do not invent products, prices, stock, or promotions.
If the user's question is ambiguous, ask which product they mean.
Keep the answer short.
Reply in the same language as the user.
Never output speaker labels such as USER: or ASSISTANT:.
`;

    const contextBlock = context
      ? `CRITICAL: You have been given real-time product data below. Use ONLY this data.\n\n${context}\n\nDo NOT invent prices, stock, or product names.`
      : `IMPORTANT: No product data is available for this query. If the user asks about a specific product's price or stock, say only "I don't have that information right now."`;
    const systemContent = [systemPrompt, runtimeGuard, contextBlock].join(
      '\n\n---\n\n',
    );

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
      temperature: 0.3,
      max_tokens: 600,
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

  private async resolveRelevantProducts(
    message: string,
    history: HistoryEntry[],
  ) {
    const currentMatches = await this.findProductsByText(message);
    if (currentMatches.length) {
      return currentMatches;
    }

    if (!this.isFollowUpQuestion(message.toLowerCase())) {
      return [];
    }

    const recentText = history
      .slice(-4)
      .reverse()
      .map((entry) => entry.content)
      .join('\n');

    return this.findProductsByText(recentText);
  }

  private async findProductsByText(text: string) {
    const keywords = this.translateKeywords(text);
    if (!keywords.length) {
      return [];
    }

    // First try: exact word/token match — nomProduit must START WITH the keyword
    // (covers "Lait entier", "Milk UHT", etc.) using a stricter filter
    const products = await this.prisma.produit.findMany({
      where: {
        OR: keywords.map((keyword) => ({
          nomProduit: { contains: keyword, mode: 'insensitive' },
        })),
      },
      orderBy: [{ quantite: 'desc' }, { nomProduit: 'asc' }],
      take: 10,
    });

    if (!products.length) return [];

    // Post-filter: keep only products where the keyword appears as a whole word
    // in the product name, not just as an accidental substring
    const filtered = products.filter((p) => {
      const name = p.nomProduit.toLowerCase();
      return keywords.some((kw) => {
        // Arabic: substring is fine (no spaces in compound words)
        if (/[\u0600-\u06FF]/.test(kw)) return name.includes(kw.toLowerCase());
        // Latin: must be a whole word inside the product name
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(name);
      });
    });

    // If post-filtering removes everything, fall back to the raw list
    return (filtered.length ? filtered : products).slice(0, 5);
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
    if (/[\u0600-\u06FF]/.test(lowerMessage)) {
      return 'ar';
    }

    const frenchHints = [
      'prix',
      'rayon',
      'categorie',
      'catégorie',
      'combien',
      'offre',
      'promotion',
      'disponible',
      'coute',
      'coûte',
      'frais',
      'fraiche',
      'fraîche',
    ];

    return frenchHints.some((hint) => lowerMessage.includes(hint))
      ? 'fr'
      : 'en';
  }

  private isAbout7anouty(lower: string) {
    return (
      lower.includes('7anouty') ||
      lower.includes("what's 7anouty") ||
      lower.includes('who are you') ||
      lower.includes('how does 7anouty work')
    );
  }

  private isOfferQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('offer') ||
      lowerMessage.includes('offers') ||
      lowerMessage.includes('promo') ||
      lowerMessage.includes('promotion') ||
      lowerMessage.includes('promotions') ||
      lowerMessage.includes('offre') ||
      lowerMessage.includes('offres')
    );
  }

  private isPriceQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('price') ||
      lowerMessage.includes('cost') ||
      lowerMessage.includes('how much') ||
      lowerMessage.includes('prix') ||
      lowerMessage.includes('coûte') ||
      lowerMessage.includes('coute') ||
      lowerMessage.includes('combien')
    );
  }

  private isRayonQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('rayon') ||
      lowerMessage.includes('aisle') ||
      lowerMessage.includes('where can i find') ||
      lowerMessage.includes('where is') ||
      lowerMessage.includes('located')
    );
  }

  private isCategoryQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('category') ||
      lowerMessage.includes('categorie') ||
      lowerMessage.includes('catégorie')
    );
  }

  private isStockQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('available') ||
      lowerMessage.includes('availability') ||
      lowerMessage.includes('in stock') ||
      lowerMessage.includes('stock') ||
      lowerMessage.includes('disponible')
    );
  }

  private isWeightQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('weight') ||
      lowerMessage.includes('weigh') ||
      lowerMessage.includes('poids') ||
      lowerMessage.includes('وزن')
    );
  }

  private isRatingQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('rating') ||
      lowerMessage.includes('rate') ||
      lowerMessage.includes('note') ||
      lowerMessage.includes('avis') ||
      lowerMessage.includes('تقييم')
    );
  }

  private isLabelsQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('label') ||
      lowerMessage.includes('labels') ||
      lowerMessage.includes('alimentaire') ||
      lowerMessage.includes('gluten') ||
      lowerMessage.includes('halal') ||
      lowerMessage.includes('vegan') ||
      lowerMessage.includes('bio')
    );
  }

  private isIngredientsQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('ingredient') ||
      lowerMessage.includes('ingredients') ||
      lowerMessage.includes('composition') ||
      lowerMessage.includes('contains') ||
      lowerMessage.includes('contenu') ||
      lowerMessage.includes('مكونات')
    );
  }

  private isAllergyQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('allergy') ||
      lowerMessage.includes('allergies') ||
      lowerMessage.includes('allergen') ||
      lowerMessage.includes('allergens') ||
      lowerMessage.includes('allergene') ||
      lowerMessage.includes('allergènes') ||
      lowerMessage.includes('allergie') ||
      lowerMessage.includes('حساسية') ||
      lowerMessage.includes('allergic')
    );
  }

  private isHealthQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('healthy') ||
      lowerMessage.includes('health') ||
      lowerMessage.includes('good for health') ||
      lowerMessage.includes('bon pour la santé') ||
      lowerMessage.includes('sain') ||
      lowerMessage.includes('santé') ||
      lowerMessage.includes('صحي') ||
      lowerMessage.includes('الصحة')
    );
  }

  private isFreshnessQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('fresh') ||
      lowerMessage.includes('frais') ||
      lowerMessage.includes('fraiche') ||
      lowerMessage.includes('fraîche')
    );
  }

  private isFollowUpQuestion(lowerMessage: string) {
    return (
      lowerMessage.includes('it') ||
      lowerMessage.includes('this') ||
      lowerMessage.includes('that') ||
      lowerMessage.includes('its') ||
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

    const isGeneralQuestion = this.isAbout7anouty(lower);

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
        const products = await this.findProductsByText(message);

        if (products.length) {
          parts.push(
            `MATCHING PRODUCTS:\n` +
              products
                .map(
                  (product) =>
                    `- ${product.nomProduit} | ${product.prixP} DA | stock=${product.quantite} | rayon=${product.rayon}`,
                )
                .join('\n'),
          );
        } else {
        }
      }
    }

    const now = new Date();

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
              .map((po) => this.formatOfferLine(po, 'en'))
              .map((line) => `- ${line}`)
              .join('\n'),
        );
      } else {
        parts.push('ACTIVE OFFERS:\nNo active offers right now.');
      }
    }

    return parts.join('\n\n');
  }
}
