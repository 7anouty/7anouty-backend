import { Test, TestingModule } from '@nestjs/testing';
import { RecusService } from './recus.service';

describe('RecusService', () => {
  let service: RecusService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RecusService],
    }).compile();

    service = module.get<RecusService>(RecusService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
