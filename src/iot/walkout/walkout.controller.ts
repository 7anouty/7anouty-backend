import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { WalkoutService } from './walkout.service';
import { WalkoutEventDto } from './dto/walkout-event.dto';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('IoT Walkout')
@Controller('devices/events')
export class WalkoutController {
  constructor(private readonly walkoutService: WalkoutService) {}

  @SkipThrottle()
  @Post('walkout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger walkout payment from ESP32 gate' })
  @ApiBody({
    type: WalkoutEventDto,
    examples: {
      default: {
        summary: 'Walkout event',
        value: {
          idCaddie: 'cmcaddie123',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Walkout payment processed',
        data: {
          orderId: 'cmorder123',
          idPanier: 'cmpan123',
          idRecu: 'cmrecu123',
          total: 1250,
          remainingSolde: 3750,
          recuUrl: '/recus/panier/cmpan123',
          recuEmailUrl: '/recus/panier/cmpan123/email',
        },
      },
    },
  })
  async handleWalkout(@Body() dto: WalkoutEventDto) {
    return this.walkoutService.processWalkout(dto.idCaddie);
  }
}