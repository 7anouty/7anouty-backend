import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

/**
 * TrackingClientService
 * 
 * Thin HTTP wrapper for communicating with the local Python DeepSORT tracker.
 * 
 * Usage:
 * - sendFrame: Called on EVERY frame (bypasses cooldown)
 * - syncBasket: Called when ADD/REMOVE events happen
 * - clearSession: Called at checkout
 */
@Injectable()
export class TrackingClientService {
  private readonly logger = new Logger(TrackingClientService.name);
  private readonly trackerUrl: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.trackerUrl =
      this.configService.get<string>('TRACKER_URL') || 'http://localhost:8000';
    
    this.logger.log(`✓ Tracker URL configured: ${this.trackerUrl}`);
  }

  /**
   * Send a frame to the Python tracker.
   * 
   * Called on EVERY frame from ESP32, regardless of NestJS cooldown.
   * This is critical — DeepSORT needs continuous frames to maintain track state.
   * 
   * Fire-and-forget: returns immediately without waiting for response.
   */
  async sendFrame(idPanier: string, frameBase64: string): Promise<void> {
    try {
      await firstValueFrom(
        this.httpService.post(
          `${this.trackerUrl}/frame/${idPanier}`,
          { frame_base64: frameBase64 },
          { timeout: 5000 },
        ),
      );
      // Success — don't log every frame (too verbose)
    } catch (error) {
      this.logger.warn(
        `Failed to send frame to tracker for panier ${idPanier}: ${error}`,
      );
      // Don't throw — let frame processing continue even if tracker is down
    }
  }

  /**
   * Sync basket state with tracker.
   * 
   * Called when:
   * - Product is ADDED via barcode/YOLO (delta = +1)
   * - Product is REMOVED by tracker (delta = -1)
   * 
   * This keeps the Python service's basket mirror in sync with the database.
   * Without this, the tracker can't verify if a product is in the basket before
   * allowing removal events.
   */
  async syncBasket(
    idPanier: string,
    productName: string,
    delta: number,
  ): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.trackerUrl}/basket/${idPanier}/sync`,
          { product_name: productName, delta },
          { timeout: 5000 },
        ),
      );
      
      this.logger.debug(
        `Synced basket: ${idPanier} | ${productName} ${delta > 0 ? '+' : ''}${delta} | ` +
        `Response: ${JSON.stringify(response.data)}`,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to sync basket with tracker: ${idPanier} | ` +
        `${productName} ${delta} | Error: ${error}`,
      );
      // Don't throw — NestJS can still function if tracker is temporarily down
    }
  }

  /**
   * Clear session when customer finishes shopping.
   * 
   * Called from cv.service.clearSession() at checkout.
   * This frees memory on the Python side for that panier's tracker instance.
   */
  async clearSession(idPanier: string): Promise<void> {
    try {
      await firstValueFrom(
        this.httpService.delete(
          `${this.trackerUrl}/session/${idPanier}`,
          { timeout: 5000 },
        ),
      );
      this.logger.log(`Session cleared on tracker: ${idPanier}`);
    } catch (error) {
      this.logger.warn(`Failed to clear session on tracker: ${idPanier} | ${error}`);
      // Don't throw — session will auto-expire after idle timeout anyway
    }
  }

  /**
   * Health check — ping the tracker to ensure it's alive.
   * Called periodically by cv.service.keepAlive().
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${this.trackerUrl}/health`, { timeout: 5000 }),
      );
      
      const isHealthy = response.data?.status === 'ok' ||
                       response.data?.status === 'model_not_loaded';
      
      if (isHealthy) {
        this.logger.debug(`Tracker health check passed`);
      } else {
        this.logger.warn(`Tracker health check returned unexpected status: ${response.data?.status}`);
      }
      
      return isHealthy;
    } catch (error) {
      this.logger.warn(`Tracker health check failed: ${error}`);
      return false;
    }
  }
}