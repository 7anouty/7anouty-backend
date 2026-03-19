import { Test, TestingModule } from '@nestjs/testing';
import { CaddieService } from './caddie.service';

describe('CaddieService', () => {
  let service: CaddieService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CaddieService],
    }).compile();

    service = module.get<CaddieService>(CaddieService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
