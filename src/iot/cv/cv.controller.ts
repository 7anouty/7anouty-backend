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
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { CvService } from './cv.service';

@ApiTags('CV')
@Controller('cv')
export class CvController {
  constructor(private readonly cvService: CvService) {}

  /**
   * Called by ESP32-CAM on every captured frame.
   * Accepts raw JPEG as multipart/form-data.
   * The stability gate inside CvService decides whether to forward to HuggingFace.
   */
  @SkipThrottle()
  @Post('scan/:idPanier')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max per frame
      fileFilter: (_req, file, cb) => {
  // Accept image/jpeg, image/jpg, and application/octet-stream
  // ESP32 HTTPClient sends octet-stream even for JPEG parts
  const accepted = /^image\/(jpeg|jpg)$/.test(file.mimetype) 
    || file.mimetype === 'application/octet-stream';
  if (!accepted) {
    return cb(new BadRequestException('Only JPEG images are accepted'), false);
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
        image: { type: 'string', format: 'binary', description: 'Raw JPEG frame' },
      },
      required: ['image'],
    },
  })
  
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        status: 'waiting',       // waiting | processing | cooldown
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

  /**
   * Called when a shopping session ends to free memory.
   */
  @SkipThrottle()
  @Delete('session/:idPanier')
  @ApiOperation({ summary: 'Clear CV session state when customer finishes shopping' })
  clearSession(@Param('idPanier') idPanier: string) {
    this.cvService.clearSession(idPanier);
    return { success: true, message: `Session cleared for panier ${idPanier}` };
  }
}