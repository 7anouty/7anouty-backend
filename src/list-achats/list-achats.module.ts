import { Module } from '@nestjs/common';
import { ListAchatsController } from './list-achats.controller';
import { ListAchatsService } from './list-achats.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ListAchatsController],
  providers: [ListAchatsService],
})
export class ListAchatsModule {}
