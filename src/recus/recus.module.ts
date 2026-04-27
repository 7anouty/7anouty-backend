import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ClientRecusController, RecusController } from './recus.controller';
import { RecusService } from './recus.service';

@Module({
  imports: [AuthModule],
  providers: [RecusService],
  controllers: [RecusController, ClientRecusController],
})
export class RecusModule {}
