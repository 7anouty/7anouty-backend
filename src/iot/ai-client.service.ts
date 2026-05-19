import { Injectable, Logger, BadRequestException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { toCvDetectionResponse } from './mappers/cv-detection.mapper';
import { Client } from '@gradio/client';

@Injectable()
export class AiClientService implements OnModuleInit {
  private readonly logger = new Logger(AiClientService.name);
  private readonly aiServiceUrl: string;
  private readonly timeout: number;
  private readonly hfToken: string;
  private gradioClient: InstanceType<typeof Client> | null = null;

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    this.aiServiceUrl = this.configService.get<string>('AI_SERVICE_URL', 'http://localhost:8000');
    this.timeout = this.configService.get<number>('AI_SERVICE_TIMEOUT', 15000);
    this.hfToken = this.configService.get<string>('HF_TOKEN', '');
  }

  async onModuleInit() {
    this.gradioClient = await Client.connect('ImadNait/7anouty');
    this.logger.log('Gradio client connected');
  }

  private async connectGradio() {
    try {
      this.gradioClient = await Client.connect('ImadNait/7anouty', {
        hf_token: this.hfToken || undefined,
      });
      this.logger.log('Gradio client connected');
    } catch (err) {
      this.logger.error(`Gradio connect failed: ${err}`);
    }
  }

  async detectProduct(imageBuffer: Buffer, cartId?: string) {
    try {
      if (!this.gradioClient) {
      this.gradioClient = await Client.connect('ImadNait/7anouty');
      }

      const blob = new Blob([new Uint8Array(imageBuffer)], { type: 'image/jpeg' });
      const result = await this.gradioClient!.predict('/predict', { image: blob });
      const data = JSON.parse(result.data[0] as string);

      this.logger.log(`AI response: ${JSON.stringify(data)}`);
      return toCvDetectionResponse(data);
    } catch (error: any) {
      this.logger.error('AI service error:', error.message);
      this.gradioClient = null;
      throw new BadRequestException('Failed to detect product from image');
    }
  }

  async checkHealth() {
    try {
      if (!this.gradioClient) await this.connectGradio();
      await this.gradioClient!.predict('/predict', { image: null });
      this.logger.log('HF keepalive: GPU invoked');
      return { status: 'healthy' };
    } catch {
      return { status: 'unhealthy' };
    }
  }
}