import { Module } from '@nestjs/common';
import { CaddiesController } from './caddie.controller';
import { CaddiesService } from './caddie.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [CaddiesController],
  providers: [CaddiesService],
})
export class CaddiesModule {}
