import { Module } from '@nestjs/common';
import { RecusService } from './recus.service';
import { RecusController } from './recus.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  providers: [RecusService],
  controllers: [RecusController]
})
export class RecusModule {}
