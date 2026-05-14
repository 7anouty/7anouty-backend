import { Module } from '@nestjs/common';
import { OffresController } from './offres.controller';
import { OffresService } from './offres.service';
import { AuthModule } from '../auth/auth.module';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { PushModule } from '../push/push.module';

@Module({
  imports: [AuthModule, CloudinaryModule, PushModule],
  controllers: [OffresController],
  providers: [OffresService],
})
export class OffresModule {}