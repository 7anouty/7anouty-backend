import { Test, TestingModule } from '@nestjs/testing';
import { WalkoutController } from './walkout.controller';

describe('WalkoutController', () => {
  let controller: WalkoutController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WalkoutController],
    }).compile();

    controller = module.get<WalkoutController>(WalkoutController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
