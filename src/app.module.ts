import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { PaniersModule } from './paniers/paniers.module';
import { RecusModule } from './recus/recus.module';
import { OffresModule } from './offres/offres.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ListAchatsModule } from './list-achats/list-achats.module';
import { CaddieModule } from './caddie/caddie.module';
import { RecommandationsModule } from './recommandations/recommandations.module';
import { FideliteModule } from './fidelite/fidelite.module';
import { ChatModule } from './chat/chat.module';
import { PaymentsModule } from './payments/payments.module';
import { IotModule } from './iot/iot.module';
import { ScheduleModule } from '@nestjs/schedule';
import { PushModule } from './push/push.module';
import { CvModule } from './iot/cv/cv.module';


@Module({
  imports: [
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 10,
      },
    ]),
    ProductsModule,
    PaniersModule,
    RecusModule,
    OffresModule,
    NotificationsModule,
    ListAchatsModule,
    CaddieModule,
    RecommandationsModule,
    FideliteModule,
    ChatModule,
    PaymentsModule,
    IotModule,
    PushModule,
    CvModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
