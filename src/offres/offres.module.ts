import { Module } from '@nestjs/common';
import { OffresService } from './offres.service';
import { OffresController } from './offres.controller';

@Module({
  providers: [OffresService],
  controllers: [OffresController]
})
export class OffresModule {}
