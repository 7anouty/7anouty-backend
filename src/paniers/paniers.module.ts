import { Module } from '@nestjs/common';
import { PaniersService } from './paniers.service';
import { PaniersController } from './paniers.controller';

@Module({
  providers: [PaniersService],
  controllers: [PaniersController]
})
export class PaniersModule {}
