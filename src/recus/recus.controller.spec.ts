import { Test, TestingModule } from '@nestjs/testing';
import { RecusController } from './recus.controller';

describe('RecusController', () => {
  let controller: RecusController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RecusController],
    }).compile();

    controller = module.get<RecusController>(RecusController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
