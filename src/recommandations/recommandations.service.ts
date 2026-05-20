import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { CreateRecommandationDto } from './dto/create-recommandation.dto';
import { UpdateRecommandationDto } from './dto/update-recommandation.dto';
import { RecommandationProductsDto } from './dto/recommandation-products.dto';
import { RecommendationTriggerDto } from './dto/recommendation-trigger.dto';
import {
  toCreateRecommandationData,
  toRecommandationResponse,
  toUpdateRecommandationData,
} from './mappers/recommandation.mapper';
import { toProductResponse } from '../products/mappers/products.mapper';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';

type ProductRecord = {
  idProduit: string;
  ingredients: string[];
  instock: 'EN_STOCK' | 'RUPTURE' | 'STOCK_FAIBLE' | null;
};

type EmbeddingMap = Record<string, number[]>;
type RecommendationScore = { productId: string; score: number };
type RecommendationResult = {
  clientId: string;
  productIds: string[];
  scores: RecommendationScore[];
  cached: boolean;
  generatedAt: string;
};

@Injectable()
export class RecommandationsService implements OnModuleInit {
  private readonly prisma = prisma;
  private readonly logger = new Logger(RecommandationsService.name);

  private user_vecs: EmbeddingMap = {};
  private product_vecs: EmbeddingMap = {};
  private user_content_vecs: EmbeddingMap = {};
  private event_embeddings: EmbeddingMap = {};
  private season_embeddings: EmbeddingMap = {};
  private product_content_vecs: EmbeddingMap = {};

  private readonly sessionCache = new Map<string, RecommendationResult>();

  async onModuleInit(): Promise<void> {
    await this.loadEmbeddings();
  }

  private async loadEmbeddings(): Promise<void> {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');

    const baseDir =
      process.env.RECOMMENDER_DATA_DIR ??
      path.resolve(process.cwd(), 'recommender-data');

    // ── helpers ──────────────────────────────────────────────────────────────

    /** Read and JSON-parse a file, with a clear error if it is missing. */
    const readJson = async (filePath: string): Promise<unknown> => {
      try {
        const raw = await fs.readFile(filePath, 'utf8');
        return JSON.parse(raw) as unknown;
      } catch (err: unknown) {
        const detail = err instanceof Error ? err.message : String(err);
        throw new Error(
          `Failed to read/parse recommender file "${filePath}": ${detail}`,
        );
      }
    };

    /**
     * Validate that every value in a parsed JSON object is a number[] of the
     * expected length, and return a typed EmbeddingMap.
     *
     * Throws a descriptive error on the first violation so configuration
     * problems are caught at startup, not silently at scoring time.
     */
    const validateEmbeddingMap = (
      raw: unknown,
      fileStem: string,
      expectedDim: number,
    ): EmbeddingMap => {
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        throw new Error(
          `"${fileStem}" must be a JSON object of { id: number[] }, got ${typeof raw}`,
        );
      }

      const result: EmbeddingMap = {};

      for (const [key, value] of Object.entries(
        raw as Record<string, unknown>,
      )) {
        if (!Array.isArray(value)) {
          throw new Error(
            `"${fileStem}": value for key "${key}" must be a number array`,
          );
        }
        if (value.length !== expectedDim) {
          throw new Error(
            `"${fileStem}": key "${key}" has dimension ${value.length}, expected ${expectedDim}`,
          );
        }
        // Coerce every element to a plain JS number — the JSON was written from
        // numpy float32/float64, so values are already numbers; this guards
        // against edge-cases (NaN/Infinity that survived JSON serialisation).
        result[key] = (value as unknown[]).map((n, i) => {
          const v = Number(n);
          if (!Number.isFinite(v)) {
            throw new Error(
              `"${fileStem}[${key}][${i}]" is not a finite number (got ${n})`,
            );
          }
          return v;
        });
      }

      return result;
    };

    // ── file paths ────────────────────────────────────────────────────────────

    const collaborativePath = path.join(
      baseDir,
      'collaborative_embeddings.json',
    );
    const productContentPath = path.join(baseDir, 'product_content_vecs.json');
    const userContentPath = path.join(baseDir, 'user_content_vecs.json');
    const eventPath = path.join(baseDir, 'event_embeddings.json');
    const seasonPath = path.join(baseDir, 'season_embeddings.json');

    // ── load all five files in parallel ──────────────────────────────────────

    const [
      collaborativeRaw,
      productContentRaw,
      userContentRaw,
      eventRaw,
      seasonRaw,
    ] = await Promise.all([
      readJson(collaborativePath),
      readJson(productContentPath),
      readJson(userContentPath),
      readJson(eventPath),
      readJson(seasonPath),
    ]);

    // ── validate collaborative embeddings ─────────────────────────────────────
    //
    //  Structure produced by pkl_to_json.py:
    //  {
    //    "user_embeddings": { clientId: number[16] },
    //    "item_embeddings": { productId: number[16] }
    //  }

    const EMBEDDING_DIM = 16; // all five pkl files use dim=16

    if (
      typeof collaborativeRaw !== 'object' ||
      collaborativeRaw === null ||
      !('user_embeddings' in collaborativeRaw) ||
      !('item_embeddings' in collaborativeRaw)
    ) {
      throw new Error(
        `"${collaborativePath}" must contain "user_embeddings" and "item_embeddings" keys`,
      );
    }

    const collab = collaborativeRaw as {
      user_embeddings: unknown;
      item_embeddings: unknown;
    };

    this.user_vecs = validateEmbeddingMap(
      collab.user_embeddings,
      'collaborative_embeddings.user_embeddings',
      EMBEDDING_DIM,
    );

    this.product_vecs = validateEmbeddingMap(
      collab.item_embeddings,
      'collaborative_embeddings.item_embeddings',
      EMBEDDING_DIM,
    );

    // ── validate the remaining four flat maps ────────────────────────────────

    this.product_content_vecs = validateEmbeddingMap(
      productContentRaw,
      'product_content_vecs',
      EMBEDDING_DIM,
    );

    this.user_content_vecs = validateEmbeddingMap(
      userContentRaw,
      'user_content_vecs',
      EMBEDDING_DIM,
    );

    this.event_embeddings = validateEmbeddingMap(
      eventRaw,
      'event_embeddings',
      EMBEDDING_DIM,
    );

    this.season_embeddings = validateEmbeddingMap(
      seasonRaw,
      'season_embeddings',
      EMBEDDING_DIM,
    );

    // ── summary log ──────────────────────────────────────────────────────────

    this.logger.log(
      [
        `Recommender embeddings loaded from "${baseDir}":`,
        `  user_vecs            = ${Object.keys(this.user_vecs).length} entries`,
        `  product_vecs         = ${Object.keys(this.product_vecs).length} entries`,
        `  product_content_vecs = ${Object.keys(this.product_content_vecs).length} entries`,
        `  user_content_vecs    = ${Object.keys(this.user_content_vecs).length} entries`,
        `  event_embeddings     = ${Object.keys(this.event_embeddings).length} entries  [${Object.keys(this.event_embeddings).join(', ')}]`,
        `  season_embeddings    = ${Object.keys(this.season_embeddings).length} entries  [${Object.keys(this.season_embeddings).join(', ')}]`,
      ].join('\n'),
    );
  }

  setEmbeddingsForTests(data: {
    user_vecs?: EmbeddingMap;
    product_vecs?: EmbeddingMap;
    user_content_vecs?: EmbeddingMap;
    product_content_vecs?: EmbeddingMap;
    event_embeddings?: EmbeddingMap;
    season_embeddings?: EmbeddingMap;
  }) {
    this.user_vecs = data.user_vecs ?? this.user_vecs;
    this.product_vecs = data.product_vecs ?? this.product_vecs;
    this.user_content_vecs = data.user_content_vecs ?? this.user_content_vecs;

    this.product_content_vecs =
      data.product_content_vecs ?? this.product_content_vecs;

    this.event_embeddings = data.event_embeddings ?? this.event_embeddings;

    this.season_embeddings = data.season_embeddings ?? this.season_embeddings;
  }

  private async ensureGerant(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { gerant: true },
    });

    if (!user || user.role !== RoleUtilisateur.GERANT || !user.gerant) {
      throw new ForbiddenException('Only gerant can manage recommandations');
    }
  }

  private async ensureClient(userId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access recommandations');
    }

    return user.client.idClient;
  }

  private async ensureProductsExist(productIds: string[]) {
    const uniqueIds = [...new Set(productIds)];
    const products = await this.prisma.produit.findMany({
      where: { idProduit: { in: uniqueIds } },
      select: { idProduit: true },
    });

    if (products.length !== uniqueIds.length) {
      throw new NotFoundException('One or more products not found');
    }

    return uniqueIds;
  }

  private toNumberArray(value: unknown, label: string): number[] {
    if (!Array.isArray(value)) {
      throw new Error(`${label} must be an array`);
    }

    return value.map((n, index) => {
      const num = Number(n);
      if (!Number.isFinite(num)) {
        throw new Error(`${label}[${index}] must be a finite number`);
      }
      return num;
    });
  }

  private cosineSimilarity(a?: number[] | null, b?: number[] | null): number {
    if (!a || !b) return 0;
    if (a.length !== b.length) return 0;

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i += 1) {
      const av = Number(a[i]);
      const bv = Number(b[i]);
      dot += av * bv;
      normA += av * av;
      normB += bv * bv;
    }

    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private meanVectors(vectors: number[][]): number[] | null {
    if (!vectors.length) return null;
    const dim = vectors[0].length;
    const out = new Array<number>(dim).fill(0);

    for (const vec of vectors) {
      if (vec.length !== dim) {
        throw new Error('Embedding shape mismatch');
      }
      for (let i = 0; i < dim; i += 1) {
        out[i] += Number(vec[i]);
      }
    }

    for (let i = 0; i < dim; i += 1) {
      out[i] /= vectors.length;
    }

    return out;
  }

  private normalizeIngredient(value: string): string {
    return value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  }

  private normalizeIngredients(values: string[] = []): string[] {
    return values.map((v) => this.normalizeIngredient(v)).filter(Boolean);
  }

  private buildSessionCacheKey(input: {
    clientId: string;
    basketIds: string[];
    activeEvent?: string;
    activeSeason?: string;
    clientAllergies: string[];
    recentPurchaseIds: string[];
    k: number;
  }): string {
    return JSON.stringify({
      clientId: input.clientId,
      basketIds: [...input.basketIds].sort(),
      activeEvent: input.activeEvent ?? null,
      activeSeason: input.activeSeason ?? null,
      clientAllergies: [...input.clientAllergies].sort(),
      recentPurchaseIds: [...input.recentPurchaseIds].sort(),
      k: input.k,
    });
  }

  private async getAllProducts(): Promise<ProductRecord[]> {
    const products = await this.prisma.produit.findMany({
      select: {
        idProduit: true,
        instock: true,
        ingredients: true,
      },
    });

    return products.map((product) => ({
      idProduit: product.idProduit,
      instock: product.instock,
      ingredients: this.normalizeIngredients(
        Array.isArray(product.ingredients)
          ? (product.ingredients as string[])
          : [],
      ),
    }));
  }

  private async getActiveBasketIdsForClient(
    clientId: string,
  ): Promise<string[]> {
    const panier = await this.prisma.panier.findFirst({
      where: { idClient: clientId, status: 'ACTIVE' },
      include: { produitPaniers: true },
      orderBy: { dateCreation: 'desc' },
    });

    return panier?.produitPaniers.map((item) => item.idProduit) ?? [];
  }

  private async getProfileAllergiesForClient(
    clientId: string,
  ): Promise<string[]> {
    const client = await this.prisma.client.findUnique({
      where: { idClient: clientId },
      select: { allergies: true },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return this.normalizeIngredients(
      (client.allergies ?? []).map((allergy) => String(allergy)),
    );
  }

  private async getRecentPurchaseIdsForClient(
    clientId: string,
  ): Promise<string[]> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentRecus = await this.prisma.recu.findMany({
      where: {
        dateR: { gte: sevenDaysAgo },
        recuPaniers: {
          some: {
            panier: {
              idClient: clientId,
            },
          },
        },
      },
      select: {
        recuPaniers: {
          select: {
            panier: {
              select: {
                produitPaniers: {
                  select: { idProduit: true },
                },
              },
            },
          },
        },
      },
    });

    return [
      ...new Set(
        recentRecus.flatMap((recu) =>
          recu.recuPaniers.flatMap((recuPanier) =>
            recuPanier.panier.produitPaniers.map((item) => item.idProduit),
          ),
        ),
      ),
    ];
  }

  private async hydrateRecommendationContext(
    clientId: string,
    options: {
      basketIds?: string[];
      activeEvent?: string;
      activeSeason?: string;
      clientAllergies?: string[];
      recentPurchaseIds?: string[];
      k?: number;
    },
  ): Promise<{
    clientId: string;
    basketIds: string[];
    activeEvent?: string;
    activeSeason?: string;
    clientAllergies: string[];
    recentPurchaseIds: string[];
    k: number;
  }> {
    const k = options.k ?? 7;
    if (!Number.isInteger(k) || k <= 0) {
      throw new BadRequestException('k must be a positive integer');
    }

    const currentContext = this.getCurrentSeasonAndEvent();

    const basketIds =
      options.basketIds !== undefined
        ? [...new Set(options.basketIds)]
        : await this.getActiveBasketIdsForClient(clientId);

    const clientAllergies =
      options.clientAllergies !== undefined
        ? this.normalizeIngredients(options.clientAllergies)
        : await this.getProfileAllergiesForClient(clientId);

    const recentPurchaseIds =
      options.recentPurchaseIds !== undefined
        ? [...new Set(options.recentPurchaseIds)]
        : await this.getRecentPurchaseIdsForClient(clientId);

    return {
      clientId,
      basketIds,
      activeEvent: options.activeEvent || currentContext.activeEvent,
      activeSeason: options.activeSeason || currentContext.activeSeason,
      clientAllergies,
      recentPurchaseIds,
      k,
    };
  }

  private validateRecommendationInput(dto: RecommendationTriggerDto): {
    clientId: string;
  } {
    const clientId = String(dto.client_id || '').trim();
    if (!clientId) {
      throw new BadRequestException('client_id is required');
    }

    return { clientId };
  }

  async recommend(
    clientId: string,
    basketIds: string[],
    activeEvent: string | undefined,
    activeSeason: string | undefined,
    clientAllergies: string[],
    allProducts: ProductRecord[],
    recentPurchaseIds: string[] = [],
    k = 7,
  ): Promise<RecommendationResult> {
    if (!clientId.trim()) {
      throw new BadRequestException('client_id is required');
    }
    if (!Number.isInteger(k) || k <= 0) {
      throw new BadRequestException('k must be a positive integer');
    }

    const uniqueBasketIds = [...new Set(basketIds)];
    const basketIdSet = new Set(uniqueBasketIds);
    const recent = new Set(recentPurchaseIds);
    const expandedAllergies = new Set(
      this.normalizeIngredients(clientAllergies),
    );

    if (expandedAllergies.has('lactose')) {
      expandedAllergies.add('lait');
    }

    const u_collab = this.user_vecs[clientId]
      ? this.toNumberArray(this.user_vecs[clientId], `user_vecs[${clientId}]`)
      : null;

    const u_content = this.user_content_vecs[clientId]
      ? this.toNumberArray(
          this.user_content_vecs[clientId],
          `user_content_vecs[${clientId}]`,
        )
      : null;

    const basketVecsList = uniqueBasketIds
      .map((pid) => this.product_vecs[pid])
      .filter(Boolean)
      .map((vec, index) => this.toNumberArray(vec, `basket_vec_${index}`));

    const v_basket = this.meanVectors(basketVecsList);

    const contextVecsList: number[][] = [];
    if (activeEvent && this.event_embeddings[activeEvent]) {
      contextVecsList.push(
        this.toNumberArray(
          this.event_embeddings[activeEvent],
          `event_embeddings[${activeEvent}]`,
        ),
      );
    }
    if (activeSeason && this.season_embeddings[activeSeason]) {
      contextVecsList.push(
        this.toNumberArray(
          this.season_embeddings[activeSeason],
          `season_embeddings[${activeSeason}]`,
        ),
      );
    }

    const v_context = this.meanVectors(contextVecsList);

    const baseWeights = {
      collab: [0.4, u_collab !== null] as const,
      content: [0.2, u_content !== null] as const,
      basket: [0.3, v_basket !== null] as const,
      context: [0.1, v_context !== null] as const,
    };

    const available = Object.fromEntries(
      Object.entries(baseWeights)
        .filter(([, [, ok]]) => ok)
        .map(([key, [weight]]) => [key, weight]),
    ) as Record<string, number>;

    const totalWeight = Object.values(available).reduce(
      (sum, weight) => sum + weight,
      0,
    );

    if (totalWeight <= 0) {
      return {
        clientId,
        productIds: [],
        scores: [],
        cached: false,
        generatedAt: new Date().toISOString(),
      };
    }

    const normWeights = Object.fromEntries(
      Object.entries(available).map(([key, weight]) => [
        key,
        weight / totalWeight,
      ]),
    ) as Record<string, number>;

    const scores: RecommendationScore[] = [];

    for (const product of allProducts) {
      const pid = product.idProduit;

      if (product.instock === 'RUPTURE') continue;
      if (basketIdSet.has(pid)) continue;
      if (recent.has(pid)) continue;

      const productIngredients = this.normalizeIngredients(
        product.ingredients ?? [],
      );
      if (
        productIngredients.some((ingredient) =>
          expandedAllergies.has(ingredient),
        )
      ) {
        continue;
      }

      const p_collab = this.product_vecs[pid]
        ? this.toNumberArray(this.product_vecs[pid], `product_vecs[${pid}]`)
        : null;

      const p_content = this.product_content_vecs[pid]
        ? this.toNumberArray(
            this.product_content_vecs[pid],
            `product_content_vecs[${pid}]`,
          )
        : null;

      let score = 0;

      if (normWeights.collab && p_collab) {
        score += normWeights.collab * this.cosineSimilarity(u_collab, p_collab);
      }
      if (normWeights.content && p_content) {
        score +=
          normWeights.content * this.cosineSimilarity(u_content, p_content);
      }
      if (normWeights.basket && p_collab) {
        score += normWeights.basket * this.cosineSimilarity(v_basket, p_collab);
      }
      if (normWeights.context && p_collab) {
        score +=
          normWeights.context * this.cosineSimilarity(v_context, p_collab);
      }

      scores.push({
        productId: pid,
        score: Number.isFinite(score) ? Number(score.toFixed(6)) : 0,
      });
    }

    scores.sort((a, b) => b.score - a.score);
    const topScores = scores.slice(0, k);

    return {
      clientId,
      productIds: topScores.map((item) => item.productId),
      scores: topScores,
      cached: false,
      generatedAt: new Date().toISOString(),
    };
  }

  async triggerRecommendation(
    userId: string,
    dto: RecommendationTriggerDto,
  ): Promise<RecommendationResult> {
    const tokenClientId = await this.ensureClient(userId);
    const validated = this.validateRecommendationInput(dto);

    if (validated.clientId !== tokenClientId) {
      throw new ForbiddenException(
        'client_id must match authenticated client. Plug token/session extraction here if body client_id is removed.',
      );
    }

    const input = await this.hydrateRecommendationContext(validated.clientId, {
      basketIds: dto.basket_ids,
      activeEvent: dto.active_event,
      activeSeason: dto.active_season,
      clientAllergies: dto.client_allergies,
      recentPurchaseIds: dto.recent_purchase_ids,
      k: dto.k,
    });

    const allProducts = await this.getAllProducts();
    const result = await this.recommend(
      input.clientId,
      input.basketIds,
      input.activeEvent,
      input.activeSeason,
      input.clientAllergies,
      allProducts,
      input.recentPurchaseIds,
      input.k,
    );

    const cacheKey = this.buildSessionCacheKey(input);
    this.sessionCache.set(cacheKey, result);

    return result;
  }

  async getClientRecommendations(
    userId: string,
    clientId: string,
    query: {
      basket_ids?: string[];
      active_event?: string;
      active_season?: string;
      client_allergies?: string[];
      recent_purchase_ids?: string[];
      k?: number;
    },
  ): Promise<RecommendationResult> {
    const tokenClientId = await this.ensureClient(userId);
    if (tokenClientId !== clientId) {
      throw new ForbiddenException(
        'client_id must match authenticated client. Plug token/session extraction here if route param is removed.',
      );
    }

    const normalized = await this.hydrateRecommendationContext(clientId, {
      basketIds: query.basket_ids,
      activeEvent: query.active_event,
      activeSeason: query.active_season,
      clientAllergies: query.client_allergies,
      recentPurchaseIds: query.recent_purchase_ids,
      k: query.k,
    });

    const cacheKey = this.buildSessionCacheKey(normalized);
    const cached = this.sessionCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const allProducts = await this.getAllProducts();
    const fresh = await this.recommend(
      normalized.clientId,
      normalized.basketIds,
      normalized.activeEvent,
      normalized.activeSeason,
      normalized.clientAllergies,
      allProducts,
      normalized.recentPurchaseIds,
      normalized.k,
    );

    this.sessionCache.set(cacheKey, fresh);
    return fresh;
  }

  async create(userId: string, dto: CreateRecommandationDto) {
    await this.ensureGerant(userId);

    const client = await this.prisma.client.findUnique({
      where: { idClient: dto.idClient },
    });
    if (!client) throw new NotFoundException('Client not found');

    const dateGeneration = dto.dateGeneration
      ? new Date(dto.dateGeneration)
      : new Date();

    const rec = await this.prisma.recommandation.create({
      data: toCreateRecommandationData(dto, dateGeneration),
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(rec);
  }

  async findAll(userId: string) {
    await this.ensureGerant(userId);

    const recs = await this.prisma.recommandation.findMany({
      orderBy: { dateGeneration: 'desc' },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return recs.map(toRecommandationResponse);
  }

  async findMine(userId: string) {
    const idClient = await this.ensureClient(userId);

    const recs = await this.prisma.recommandation.findMany({
      where: { idClient },
      orderBy: { dateGeneration: 'desc' },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return recs.map(toRecommandationResponse);
  }

  async findOne(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    if (!rec) throw new NotFoundException('Recommandation not found');
    return toRecommandationResponse(rec);
  }

  async update(userId: string, idRec: string, dto: UpdateRecommandationDto) {
    await this.ensureGerant(userId);

    const existing = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!existing) throw new NotFoundException('Recommandation not found');

    const dateGeneration = dto.dateGeneration
      ? new Date(dto.dateGeneration)
      : undefined;

    const updated = await this.prisma.recommandation.update({
      where: { idRec },
      data: toUpdateRecommandationData(dto, dateGeneration),
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(updated);
  }

  async remove(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const deleted = await this.prisma.recommandation.delete({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });

    return toRecommandationResponse(deleted);
  }

  async listProducts(userId: string, idRec: string) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
      include: { recommandationProduits: { include: { produit: true } } },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    return rec.recommandationProduits.map((rp) =>
      toProductResponse(rp.produit),
    );
  }

  async addProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    const productIds = await this.ensureProductsExist(dto.productIds);

    await this.prisma.recommandationProduit.createMany({
      data: productIds.map((idProduit) => ({ idRec, idProduit })),
      skipDuplicates: true,
    });

    return this.findOne(userId, idRec);
  }

  async replaceProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    const productIds = await this.ensureProductsExist(dto.productIds);

    await this.prisma.$transaction([
      this.prisma.recommandationProduit.deleteMany({ where: { idRec } }),
      this.prisma.recommandationProduit.createMany({
        data: productIds.map((idProduit) => ({ idRec, idProduit })),
        skipDuplicates: true,
      }),
    ]);

    return this.findOne(userId, idRec);
  }

  async removeProducts(
    userId: string,
    idRec: string,
    dto: RecommandationProductsDto,
  ) {
    await this.ensureGerant(userId);

    const rec = await this.prisma.recommandation.findUnique({
      where: { idRec },
    });
    if (!rec) throw new NotFoundException('Recommandation not found');

    await this.prisma.recommandationProduit.deleteMany({
      where: { idRec, idProduit: { in: dto.productIds } },
    });

    return this.findOne(userId, idRec);
  }

  private async filterDiverseProducts(
    aiProductIds: string[],
    basketIds: string[],
    maxTotal: number = 28,
    carouselSize: number = 5,
  ): Promise<{
    carousel: string[];
    detail: string[];
    filteredCount: number;
  }> {
    const basketProducts = await this.prisma.produit.findMany({
      where: { idProduit: { in: basketIds } },
      select: { idProduit: true, categorie: true, nomProduit: true },
    });

    const basketByCategory = new Map<string, Set<string>>();
    const basketCategories = new Set<string>();

    for (const p of basketProducts) {
      basketCategories.add(p.categorie);
      if (!basketByCategory.has(p.categorie)) {
        basketByCategory.set(p.categorie, new Set());
      }
      basketByCategory.get(p.categorie)!.add(p.nomProduit.toLowerCase());
    }

    const productsMap = new Map<string, any>();
    const allProds = await this.prisma.produit.findMany({
      where: { idProduit: { in: aiProductIds } },
      select: { idProduit: true, nomProduit: true, categorie: true },
    });

    for (const p of allProds) {
      productsMap.set(p.idProduit, p);
    }

    const isSimilarName = (name1: string, name2: string): boolean => {
      const a = name1.toLowerCase().trim();
      const b = name2.toLowerCase().trim();

      if (a === b || a.includes(b) || b.includes(a)) return true;

      const chipKeywords = [
        'pringles',
        'lay',
        'doritos',
        'cheetos',
        'frito',
        'chips',
        'crisp',
        'snack',
      ];
      const chocolateKeywords = [
        'snickers',
        'mars',
        'bounty',
        'cadbury',
        'milka',
        'chocolate',
        'twix',
      ];
      const drinkKeywords = [
        'coca',
        'pepsi',
        'sprite',
        'fanta',
        'juice',
        'drink',
        'soda',
        'cola',
      ];

      const allKeywords = [
        ...chipKeywords,
        ...chocolateKeywords,
        ...drinkKeywords,
      ];
      const aKeywords = allKeywords.filter((k) => a.includes(k));
      const bKeywords = allKeywords.filter((k) => b.includes(k));

      if (aKeywords.length > 0 && bKeywords.length > 0) {
        const overlap = aKeywords.filter((k) => bKeywords.includes(k));
        return overlap.length > 0;
      }

      let match = 0;
      const minLen = Math.min(a.length, b.length);
      for (let i = 0; i < minLen; i++) {
        if (a[i] === b[i]) match++;
      }
      const similarity = match / Math.max(a.length, b.length);
      return similarity > 0.7;
    };

    let closestProductId: string | null = null;
    let closestCategory: string | null = null;

    for (const id of aiProductIds) {
      const prod = productsMap.get(id);
      if (!prod) continue;

      const basketNamesInCategory = basketByCategory.get(prod.categorie);
      if (basketNamesInCategory && basketNamesInCategory.size > 0) {
        for (const basketName of basketNamesInCategory) {
          if (isSimilarName(basketName, prod.nomProduit)) {
            closestProductId = id;
            closestCategory = prod.categorie;
            break;
          }
        }
      }

      if (closestProductId) break;
    }

    const selected: string[] = [];
    const usedCategories = new Map<string, number>();

    if (closestProductId && closestCategory) {
      selected.push(closestProductId);
      usedCategories.set(closestCategory, 1);
    }

    for (const id of aiProductIds) {
      if (selected.length >= carouselSize) break;

      if (id === closestProductId) continue;
      if (basketIds.includes(id)) continue;

      const prod = productsMap.get(id);
      if (!prod) continue;

      const categoryCount = usedCategories.get(prod.categorie) ?? 0;

      if (categoryCount >= 2) continue;

      if (basketByCategory.has(prod.categorie)) {
        if (selected.length < carouselSize - 1) continue;
      }

      selected.push(id);
      usedCategories.set(prod.categorie, categoryCount + 1);
    }

    for (const id of aiProductIds) {
      if (selected.length >= carouselSize) break;
      if (selected.includes(id)) continue;
      if (basketIds.includes(id)) continue;

      const prod = productsMap.get(id);
      if (!prod) continue;

      const categoryCount = usedCategories.get(prod.categorie) ?? 0;
      if (categoryCount >= 3) continue;

      if (!selected.includes(id)) {
        selected.push(id);
        usedCategories.set(prod.categorie, categoryCount + 1);
      }
    }

    const carousel = selected.slice(0, carouselSize);
    const detail = selected.slice(0, 20);
    const filteredCount = aiProductIds.length - selected.length;

    return { carousel, detail, filteredCount };
  }

  async buildTriggeredRecommendationForPanier(
    userId: string,
    idPanier: string,
    query: Pick<
      RecommendationQueryDto,
      | 'active_event'
      | 'active_season'
      | 'client_allergies'
      | 'recent_purchase_ids'
      | 'k'
    > = {},
  ): Promise<{
    productIds: string[];
    detailProductIds: string[];
    filteredCount: number;
    cached: boolean;
    generatedAt: string;
  }> {
    const clientId = await this.ensureClient(userId);

    const panier = await this.prisma.panier.findFirst({
      where: {
        idPanier,
        idClient: clientId,
      },
      include: {
        produitPaniers: true,
      },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const basketIds = panier.produitPaniers.map((item) => item.idProduit);
    this.clearClientCache(clientId);

    const normalized = await this.hydrateRecommendationContext(clientId, {
      basketIds,
      activeEvent: query.active_event,
      activeSeason: query.active_season,
      clientAllergies: query.client_allergies,
      recentPurchaseIds: query.recent_purchase_ids,
      k: query.k ?? 30,
    });

    const cacheKey = this.buildSessionCacheKey(normalized);
    const cached = this.sessionCache.get(cacheKey);

    if (cached) {
      const { carousel, detail, filteredCount } =
        await this.filterDiverseProducts(cached.productIds, basketIds, 28, 5);

      return {
        productIds: carousel,
        detailProductIds: detail,
        filteredCount,
        cached: true,
        generatedAt: cached.generatedAt,
      };
    }

    const allProducts = await this.getAllProducts();

    const fresh = await this.recommend(
      normalized.clientId,
      normalized.basketIds,
      normalized.activeEvent,
      normalized.activeSeason,
      normalized.clientAllergies,
      allProducts,
      normalized.recentPurchaseIds,
      normalized.k,
    );

    const { carousel, detail, filteredCount } =
      await this.filterDiverseProducts(fresh.productIds, basketIds, 28, 5);

    this.sessionCache.set(cacheKey, fresh);

    return {
      productIds: carousel,
      detailProductIds: detail,
      filteredCount,
      cached: false,
      generatedAt: fresh.generatedAt,
    };
  }

  private getCurrentSeasonAndEvent(): {
    activeEvent?: string;
    activeSeason?: string;
  } {
    const now = new Date();
    const month = now.getMonth();
    const day = now.getDate();
    const dayOfWeek = now.getDay();

    // Determine season (adjust for your region)
    let activeSeason: string | undefined;
    if (month >= 2 && month <= 4) {
      activeSeason = 'spring';
    } else if (month >= 5 && month <= 7) {
      activeSeason = 'summer';
    } else if (month >= 8 && month <= 10) {
      activeSeason = 'fall';
    } else {
      activeSeason = 'winter';
    }

    // Determine event
    let activeEvent: string | undefined = 'normal';

    // Friday check
    if (dayOfWeek === 5) {
      activeEvent = 'vendredi';
    }

    // Ramadan (approximate: March 28 - April 27 in 2025)
    if (month === 2 || month === 3) {
      activeEvent = 'ramadan';
    }

    // Eid (approximate: April 10 in 2025)
    if (month === 3 && day >= 8 && day <= 12) {
      activeEvent = 'aid';
    }

    return { activeEvent, activeSeason };
  }

  private clearClientCache(clientId: string): void {
    const keysToDelete: string[] = [];
    for (const key of this.sessionCache.keys()) {
      try {
        const parsed = JSON.parse(key);
        if (parsed.clientId === clientId) {
          keysToDelete.push(key);
        }
      } catch {
        // skip
      }
    }
    for (const key of keysToDelete) {
      this.sessionCache.delete(key);
    }
    if (keysToDelete.length > 0) {
      this.logger.log(
        `✅ Cleared ${keysToDelete.length} cache entries for client ${clientId}`,
      );
    }
  }
}
