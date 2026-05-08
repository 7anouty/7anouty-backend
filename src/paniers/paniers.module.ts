import { Module } from '@nestjs/common';
import { PaniersService } from './paniers.service';
import { PaniersController } from './paniers.controller';
import { AuthModule } from '../auth/auth.module';
import { FideliteService } from '../fidelite/fidelite.service';
import { JwtService } from '@nestjs/jwt';

@Module({
  imports: [AuthModule],
  providers: [PaniersService, FideliteService, JwtService],
  controllers: [PaniersController]
})
export class PaniersModule {}
