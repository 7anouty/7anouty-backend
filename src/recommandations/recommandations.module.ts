import { Module, forwardRef } from '@nestjs/common';
import { RecommandationsController } from './recommandations.controller';
import { RecommandationsService } from './recommandations.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [RecommandationsController],
  providers: [RecommandationsService],
  exports: [RecommandationsService],
})
export class RecommandationsModule {}
