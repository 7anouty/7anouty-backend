import { Module } from '@nestjs/common';
import { FideliteService } from './fidelite.service';
import { FideliteController } from './fidelite.controller';

@Module({
  controllers: [FideliteController],
  providers: [FideliteService],
  exports: [FideliteService],
})
export class FideliteModule {}
