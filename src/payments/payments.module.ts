import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { PaymentsController, PaymentsPublicController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { FideliteService } from '../fidelite/fidelite.service';

@Module({
  imports: [ConfigModule, AuthModule],
  providers: [PaymentsService, FideliteService],
  controllers: [PaymentsController, PaymentsPublicController],
  exports: [PaymentsService],
})
export class PaymentsModule {}
