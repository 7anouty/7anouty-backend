import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PaymentsModule } from '../payments/payments.module';
import { IotController } from './iot.controller';
import { IotService } from './iot.service';
import { WalkoutService } from './walkout/walkout.service';
import { WalkoutController } from './walkout/walkout.controller';
import { WalkoutGateway } from './walkout/walkout.gateway';

@Module({
  imports: [
    PaymentsModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'jwtSecretKeyyy',
      signOptions: { expiresIn: '1h' },
    }),
  ],
  controllers: [IotController, WalkoutController],
  providers: [IotService, WalkoutService, WalkoutGateway],
})
export class IotModule {}
