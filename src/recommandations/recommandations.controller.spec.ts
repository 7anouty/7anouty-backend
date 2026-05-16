import { Test } from '@nestjs/testing';
import { RecommandationsController } from '../recommandations.controller';
import { RecommandationsService } from '../recommandations.service';

describe('RecommandationsController', () => {
  it('POST /recommandations/trigger returns generated recommendations', async () => {
    const serviceMock = {
      triggerRecommendation: jest.fn().mockResolvedValue({
        clientId: 'cmclient123',
        productIds: ['cmprod1', 'cmprod2'],
        scores: [
          { productId: 'cmprod1', score: 0.91 },
          { productId: 'cmprod2', score: 0.87 },
        ],
        cached: false,
        generatedAt: '2026-05-15T17:00:00.000Z',
      }),
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [RecommandationsController],
      providers: [
        { provide: RecommandationsService, useValue: serviceMock },
      ],
    }).compile();

    const controller = moduleRef.get(RecommandationsController);

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as any;

    await controller.trigger(
      { user: { sub: 'user-1' } } as any,
      {
        client_id: 'cmclient123',
        basket_ids: ['cmprod10'],
        active_event: 'ramadan',
        active_season: 'summer',
        client_allergies: ['lactose'],
        recent_purchase_ids: ['cmprod9'],
      },
      res,
    );

    expect(serviceMock.triggerRecommendation).toHaveBeenCalled();
  });
});
