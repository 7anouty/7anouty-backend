import { Module } from '@nestjs/common';
import { ListAchatsService } from './list-achats.service';
import { ListAchatsController } from './list-achats.controller';

@Module({
  providers: [ListAchatsService],
  controllers: [ListAchatsController]
})
export class ListAchatsModule {}
