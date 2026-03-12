import { Module } from '@nestjs/common';
import { RecusService } from './recus.service';
import { RecusController } from './recus.controller';

@Module({
  providers: [RecusService],
  controllers: [RecusController]
})
export class RecusModule {}
