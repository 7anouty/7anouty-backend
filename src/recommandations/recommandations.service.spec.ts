import { RecommandationsService } from '../recommandations.service';

describe('RecommandationsService.recommend', () => {
  let service: RecommandationsService;

  beforeEach(() => {
    service = new RecommandationsService();
    service.setEmbeddingsForTests({
      user_vecs: {
        clientA: [1, 0],
      },
      product_vecs: {
        p1: [1, 0],
        p2: [0.8, 0.2],
        p3: [0, 1],
        p4: [0.7, 0.3],
      },
      user_content_vecs: {
        clientA: [1, 0],
        clientNew: [0, 1],
      },
      event_embeddings: {
        ramadan: [1, 0],
      },
      season_embeddings: {
        summer: [1, 0],
      },
    });
    (service as any).product_content_vecs = {
      p1: [1, 0],
      p2: [0.8, 0.2],
      p3: [0, 1],
      p4: [0.6, 0.4],
    };
  });

  it('returns recommendations for a regular client with basket and applies filters', async () => {
    const allProducts = [
      { idProduit: 'p1', instock: 'EN_STOCK', ingredients: ['lait'] },
      { idProduit: 'p2', instock: 'EN_STOCK', ingredients: ['tomate'] },
      { idProduit: 'p3', instock: 'RUPTURE', ingredients: ['riz'] },
      { idProduit: 'p4', instock: 'EN_STOCK', ingredients: ['poisson'] },
    ];

    const result = await service.recommend(
      'clientA',
      ['p1'],
      'ramadan',
      'summer',
      ['lactose'],
      allProducts,
      [],
      7,
    );

    expect(result.productIds).toEqual(['p2', 'p4']);
    expect(result.scores[0].score).toBeGreaterThan(result.scores[1].score);
  });

  it('supports cold start for a new client with content/context only', async () => {
    const allProducts = [
      { idProduit: 'p1', instock: 'EN_STOCK', ingredients: ['tomate'] },
      { idProduit: 'p2', instock: 'EN_STOCK', ingredients: ['riz'] },
      { idProduit: 'p3', instock: 'EN_STOCK', ingredients: ['semoule'] },
    ];

    (service as any).product_content_vecs = {
      p1: [0, 1],
      p2: [0.2, 0.8],
      p3: [1, 0],
    };

    const result = await service.recommend(
      'clientNew',
      [],
      undefined,
      undefined,
      [],
      allProducts,
      ['p2'],
      7,
    );

    expect(result.productIds[0]).toBe('p1');
    expect(result.productIds).not.toContain('p2');
  });
});
