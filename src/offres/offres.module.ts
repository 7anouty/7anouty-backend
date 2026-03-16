import { Module } from '@nestjs/common';
import { OffresController } from './offres.controller';
import { OffresService } from './offres.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [OffresController],
  providers: [OffresService],
})
export class OffresModule {}
