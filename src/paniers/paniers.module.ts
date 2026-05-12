import { Module } from '@nestjs/common';
import { PaniersService } from './paniers.service';
import { PaniersController } from './paniers.controller';
import { AuthModule } from '../auth/auth.module';
import { FideliteService } from '../fidelite/fidelite.service';
import { JwtService } from '@nestjs/jwt';
import { WalkoutGateway } from '../iot/walkout/walkout.gateway';
import { PaymentsService } from '../payments/payments.service';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [AuthModule],
  providers: [PaniersService, FideliteService, JwtService, WalkoutGateway, PaymentsService, ConfigService],
  controllers: [PaniersController]
})
export class PaniersModule {}
