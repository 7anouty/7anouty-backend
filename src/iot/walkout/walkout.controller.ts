import { Body, Controller, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { WalkoutService } from './walkout.service';
import { WalkoutEventDto } from './dto/walkout-event.dto';

@ApiTags('IoT Walkout')
@Controller('devices/events')
export class WalkoutController {
  constructor(private readonly walkoutService: WalkoutService) {}

  @Post('walkout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger walkout payment from ESP32 gate' })
  @ApiQuery({ name: 'test', required: false, type: Boolean, description: 'Skip payment, emit fake walkout result' })
  @ApiBody({
    type: WalkoutEventDto,
    examples: {
      default: {
        summary: 'Walkout event',
        value: { idCaddie: 'cmcaddie123' },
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
  async handleWalkout(
    @Body() dto: WalkoutEventDto,
    @Query('test') test?: string,
  ) {
    if (test === 'true') {
      return this.walkoutService.triggerTestWalkout(dto.idCaddie);
    }
    return this.walkoutService.processWalkout(dto.idCaddie);
  }
}import { Body, Controller, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { WalkoutService } from './walkout.service';
import { WalkoutEventDto } from './dto/walkout-event.dto';

@ApiTags('IoT Walkout')
@Controller('devices/events')
export class WalkoutController {
  constructor(private readonly walkoutService: WalkoutService) {}

  @Post('walkout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger walkout payment from ESP32 gate' })
  @ApiQuery({ name: 'test', required: false, type: Boolean, description: 'Skip payment, emit fake walkout result' })
  @ApiBody({
    type: WalkoutEventDto,
    examples: {
      default: {
        summary: 'Walkout event',
        value: { idCaddie: 'cmcaddie123' },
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
  async handleWalkout(
    @Body() dto: WalkoutEventDto,
    @Query('test') test?: string,
  ) {
    if (test === 'true') {
      return this.walkoutService.triggerTestWalkout(dto.idCaddie);
    }
    return this.walkoutService.processWalkout(dto.idCaddie);
  }
}import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { WalkoutService } from './walkout.service';
import { WalkoutEventDto } from './dto/walkout-event.dto';

@ApiTags('IoT Walkout')
@Controller('devices/events')
export class WalkoutController {
  constructor(private readonly walkoutService: WalkoutService) {}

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
