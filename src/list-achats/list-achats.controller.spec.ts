import { Test, TestingModule } from '@nestjs/testing';
import { ListAchatsController } from './list-achats.controller';

describe('ListAchatsController', () => {
  let controller: ListAchatsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ListAchatsController],
    }).compile();

    controller = module.get<ListAchatsController>(ListAchatsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
