import { Module, forwardRef } from '@nestjs/common'; 
import { JwtModule } from '@nestjs/jwt';
import { PaymentsModule } from '../payments/payments.module';
import { IotController } from './iot.controller';
import { IotService } from './iot.service';
import { WalkoutService } from './walkout/walkout.service';
import { WalkoutController } from './walkout/walkout.controller';
import { WalkoutGateway } from './walkout/walkout.gateway';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { CvModule } from './cv/cv.module';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PaymentsModule,
    ConfigModule,
    HttpModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'jwtSecretKeyyy',
      signOptions: { expiresIn: '1h' },
    }),
    forwardRef(() => CvModule),  
  ],
  controllers: [IotController, WalkoutController],
  providers: [IotService, WalkoutService, WalkoutGateway],
  exports: [WalkoutGateway, IotService],
})
export class IotModule {}
