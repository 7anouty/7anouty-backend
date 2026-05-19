import { Module, forwardRef } from '@nestjs/common';
import { RecommandationsController } from './recommandations.controller';
import { RecommandationsService } from './recommandations.service';
import { AuthModule } from '../auth/auth.module';
import { InteractionService } from './interaction/interaction.service';
 
@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [RecommandationsController],
  providers: [RecommandationsService, InteractionService],
  exports: [RecommandationsService, InteractionService], 
})
export class RecommandationsModule {}