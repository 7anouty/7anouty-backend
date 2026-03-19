import { Module } from '@nestjs/common';
import { CaddieService } from './caddie.service';
import { CaddieController } from './caddie.controller';

@Module({
  providers: [CaddieService],
  controllers: [CaddieController]
})
export class CaddieModule {}
