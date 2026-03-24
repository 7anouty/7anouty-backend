import { Module } from '@nestjs/common';
import { RecommandationsService } from './recommandations.service';
import { RecommandationsController } from './recommandations.controller';

@Module({
  providers: [RecommandationsService],
  controllers: [RecommandationsController]
})
export class RecommandationsModule {}
