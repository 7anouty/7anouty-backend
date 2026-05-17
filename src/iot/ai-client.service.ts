import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import FormData from 'form-data';
import { toCvDetectionResponse } from './mappers/cv-detection.mapper';
import { Client } from '@gradio/client';
@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly aiServiceUrl: string;
  private readonly timeout: number;
  private readonly hfToken: string; // ← add this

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
    try {
      const client = await Client.connect('ImadNait/7anouty');

      const uint8Array = new Uint8Array(imageBuffer);

      const blob = new Blob([uint8Array], {
        type: 'image/jpeg',
      });

      const result = await client.predict('/predict', {
        image: blob,
      });

      const data = JSON.parse(result.data[0] as string);

      this.logger.log(`AI service response: ${JSON.stringify(data)}`);

      return toCvDetectionResponse(data);
    } catch (error: any) {
      this.logger.error('AI service error:', error.message);
      throw new BadRequestException('Failed to detect product from image');
    }
  }

  async checkHealth() {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.aiServiceUrl}/health`, {
          timeout: 2000,
          headers: {
            ...(this.hfToken
              ? { Authorization: `Bearer ${this.hfToken}` }
              : {}), // ← add this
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
