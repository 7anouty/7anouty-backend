import { Test, TestingModule } from '@nestjs/testing';
import { WalkoutService } from './walkout.service';

describe('WalkoutService', () => {
  let service: WalkoutService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WalkoutService],
    }).compile();

    service = module.get<WalkoutService>(WalkoutService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
