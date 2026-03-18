import { Test, TestingModule } from '@nestjs/testing';
import { ListAchatsService } from './list-achats.service';

describe('ListAchatsService', () => {
  let service: ListAchatsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ListAchatsService],
    }).compile();

    service = module.get<ListAchatsService>(ListAchatsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
