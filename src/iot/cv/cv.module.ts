import { Module, forwardRef } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MulterModule } from '@nestjs/platform-express';
import { CvController } from './cv.controller';
import { CvService } from './cv.service';
import { AiClientService } from '../ai-client.service';
import { IotModule } from '../iot.module';
import { ConfigModule } from '@nestjs/config';
import { TrackingClientService } from './tracking-client.service';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    MulterModule.register({ limits: { fileSize: 5 * 1024 * 1024 } }),
    forwardRef(() => IotModule),
  ],
  controllers: [CvController],
  providers: [CvService, AiClientService, TrackingClientService],
  exports: [CvService],
})
export class CvModule {}
