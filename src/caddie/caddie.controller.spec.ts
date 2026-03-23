import { Test, TestingModule } from '@nestjs/testing';
import { CaddieController } from './caddie.controller';

describe('CaddieController', () => {
  let controller: CaddieController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CaddieController],
    }).compile();

    controller = module.get<CaddieController>(CaddieController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
