import {
  BadRequestException,
  Controller,
  Delete,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { CvService } from './cv.service';

@ApiTags('CV')
@Controller('cv')
export class CvController {
  constructor(private readonly cvService: CvService) {}

  @SkipThrottle()
  @Post('scan/:idPanier')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.match(/^image\/(jpeg|jpg)$/)) {
          return cb(
            new BadRequestException('Only JPEG images are accepted'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Receive a JPEG frame from ESP32-CAM for CV product detection',
    description:
      'ESP32 sends every captured frame here. NestJS runs a stability gate ' +
      '(4 consecutive similar frames) then dispatches 7 frames in parallel to ' +
      'HuggingFace. Result is pushed to the tablet via WebSocket — not returned here.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'Raw JPEG frame',
        },
      },
      required: ['image'],
    },
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        status: 'waiting',
      },
    },
  })
  async receiveFrame(
    @Param('idPanier') idPanier: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No image file provided');
    }
    return this.cvService.handleFrame(idPanier, file.buffer);
  }

  @SkipThrottle()
  @Post('result/:idPanier')
  @ApiOperation({ summary: 'Receive direct CV result for a panier' })
  async receiveResult(
    @Param('idPanier') idPanier: string,
    @Body() body: { productName: string; confidence: number },
  ) {
    return this.cvService.handleDirectResult(
      idPanier,
      body.productName,
      body.confidence,
    );
  }

  @SkipThrottle()
  @Delete('session/:idPanier')
  @ApiOperation({
    summary: 'Clear CV session state when customer finishes shopping',
  })
  clearSession(@Param('idPanier') idPanier: string) {
    this.cvService.clearSession(idPanier);
    return { success: true, message: `Session cleared for panier ${idPanier}` };
  }

  @SkipThrottle()
  @Post('remove/:idPanier')
  @ApiOperation({ summary: 'Handle removal from tracker' })
  async handleRemoveEvent(
    @Param('idPanier') idPanier: string,
    @Body() body: { productName: string },
  ) {
    return this.cvService.handleRemoveEvent(idPanier, body.productName);
  }
}
