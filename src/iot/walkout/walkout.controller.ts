import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WalkoutService } from './walkout.service';
import { WalkoutEventDto } from './dto/walkout-event.dto';

@ApiTags('IoT Walkout')
@Controller('devices/events')
export class WalkoutController {
  constructor(private readonly walkoutService: WalkoutService) {}

  @Post('walkout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger walkout payment from ESP32 gate' })
  async handleWalkout(@Body() dto: WalkoutEventDto) {
    return this.walkoutService.processWalkout(dto.idCaddie);
  }
}