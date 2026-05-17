import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import FormData from 'form-data';
import { toCvDetectionResponse } from './mappers/cv-detection.mapper';
import sharp from 'sharp';

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly aiServiceUrl: string;
  private readonly timeout: number;
  private readonly hfToken: string;          // ← add this

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    this.aiServiceUrl = this.configService.get<string>(
      'AI_SERVICE_URL',
      'http://localhost:8000',
    );
    this.timeout = this.configService.get<number>('AI_SERVICE_TIMEOUT', 15000);
    this.hfToken = this.configService.get<string>('HF_TOKEN', '');
    console.log(this.hfToken);
    
  }

 async detectProduct(imageBuffer: Buffer, cartId?: string) {
  try{
  // Resize to 320x320 before sending — YOLOv8 works fine at this resolution
  const resized = await sharp(imageBuffer)
    .resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0 } })
    .jpeg({ quality: 80 })
    .toBuffer();

  const formData = new FormData();
  formData.append('file', resized, { 
    filename: 'product.jpg',
    contentType: 'image/jpeg',
  });

      if (cartId) {
        formData.append('cart_id', cartId);
      }

      this.logger.log(
        `Sending image to AI service: ${this.aiServiceUrl}/classify`,
      );

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.aiServiceUrl}/classify`,
          formData,
          {
            timeout: this.timeout,
            headers: {
              ...formData.getHeaders(),
              ...(this.hfToken ? { Authorization: `Bearer ${this.hfToken}` } : {}), // ← add this
            },
          },
        ),
      );

      this.logger.log(
        `AI service response: ${JSON.stringify(response.data)}`,
      );

      return toCvDetectionResponse(response.data);
    } catch (error: any) {
      this.logger.error('AI service error:', error.message);

      if (error.response?.status === 404) {
        return {
          success: false,
          error: 'NO_PRODUCT_DETECTED',
          message: 'No product detected with sufficient confidence',
          suggestedAction: 'USE_BARCODE_SCANNER',
        };
      }

      if (error.code === 'ECONNREFUSED') {
        throw new BadRequestException(
          'AI service unavailable - please use barcode scanner',
        );
      }

      throw new BadRequestException('Failed to detect product from image');
    }
  }

  async checkHealth() {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.aiServiceUrl}/health`, {
          timeout: 2000,
          headers: {
            ...(this.hfToken ? { Authorization: `Bearer ${this.hfToken}` } : {}), // ← add this
          },
        }),
      );

      return response.data;
    } catch (error) {
      this.logger.error('AI service health check failed:', error);
      return { status: 'unhealthy' };
    }
  }
}