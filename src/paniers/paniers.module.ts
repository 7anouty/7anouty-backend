import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PaniersController } from './paniers.controller';
import { PaniersService } from './paniers.service';
import { FideliteModule } from '../fidelite/fidelite.module';
import { IotModule } from '../iot/iot.module';
import { PaymentsModule } from '../payments/payments.module';
import { RecommandationsModule } from '../recommandations/recommandations.module';

@Module({
  imports: [
    JwtModule,
    FideliteModule,
    IotModule,
    PaymentsModule,
    forwardRef(() => RecommandationsModule),
  ],
  controllers: [PaniersController],
  providers: [PaniersService],
  exports: [PaniersService],
})
export class PaniersModule {}