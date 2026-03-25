import { Module } from '@nestjs/common';
import { RecommandationsController } from './recommandations.controller';
import { RecommandationsService } from './recommandations.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [RecommandationsController],
  providers: [RecommandationsService],
})
export class RecommandationsModule {}
