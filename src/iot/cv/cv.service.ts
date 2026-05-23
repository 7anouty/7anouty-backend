import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AiClientService } from '../ai-client.service';
import { WalkoutGateway } from '../walkout/walkout.gateway';
import { IotService } from '../iot.service';
import { DetectionMethod } from '../dto/add-product-cv.dto';
import { Cron } from '@nestjs/schedule';
import { TrackingClientService } from './tracking-client.service';
const CONFIDENCE_THRESHOLD = 0.45;
const COOLDOWN_MS = 5000;
const DEDUP_WINDOW_MS = 5000; // ignore same product within 10s
const FRAMES_TO_SEND = 1;
const DIFF_THRESHOLD = 20;

interface SessionState {
  frameBuffer: Buffer[];
  lastFrame: Buffer | null;
  stableCount: number;
  lastSentTime: number;
  lastScannedProduct: string | null;
  lastScannedTime: number;
}

@Injectable()
export class CvService implements OnModuleInit {
  private readonly logger = new Logger(CvService.name);
  private readonly sessions = new Map<string, SessionState>();

  constructor(
    private readonly aiClient: AiClientService,
    private readonly walkoutGateway: WalkoutGateway,
    private readonly iotService: IotService,
    private readonly trackingClient: TrackingClientService,
  ) {}

  @Cron('*/1 * * * *')
  async keepAlive() {
    try {
      await this.aiClient.checkHealth();
      this.logger.log('HuggingFace Space pinged — kept warm');
    } catch (err) {
      this.logger.warn(`HuggingFace ping failed: ${err}`);
    }
  }

  async onModuleInit() {
    await this.aiClient.checkHealth();
    this.logger.log('HuggingFace warmed on startup');
  }

  // ─── Called by CvController on every frame from ESP32 ───────────────────────

  async handleFrame(
    idPanier: string,
    imageBuffer: Buffer,
  ): Promise<{ status: string }> {
    const state = this.getOrCreateSession(idPanier);
    const now = Date.now();

    if (now - state.lastSentTime < COOLDOWN_MS) {
      return { status: 'cooldown' };
    }

    state.frameBuffer.push(imageBuffer);

    if (state.frameBuffer.length < FRAMES_TO_SEND) {
      return { status: 'waiting' };
    }

    const framesToDispatch = [...state.frameBuffer];
    state.frameBuffer = [];
    state.lastSentTime = now;

    this.dispatchFrames(idPanier, framesToDispatch).catch((err) =>
      this.logger.error(`dispatchFrames error for panier ${idPanier}: ${err}`),
    );

    return { status: 'processing' };
  }

  // ─── Send all frames in parallel, pick best confidence ──────────────────────

  private async dispatchFrames(
    idPanier: string,
    frames: Buffer[],
  ): Promise<void> {
    this.logger.log(
      `Dispatching ${frames.length} frames in parallel for panier ${idPanier}`,
    );

    const results = await Promise.allSettled(
      frames.map((frame) => this.aiClient.detectProduct(frame, idPanier)),
    );

    const valid = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => (r as PromiseFulfilledResult<any>).value)
      .filter(
        (r) =>
          r?.success &&
          typeof r.confidence === 'number' &&
          r.confidence >= CONFIDENCE_THRESHOLD,
      )
      .sort((a, b) => b.confidence - a.confidence);

    if (!valid.length) {
      this.logger.warn(
        `Low confidence on all ${frames.length} frames for panier ${idPanier} — resetting cooldown`,
      );

      const state = this.sessions.get(idPanier);
      if (state) state.lastSentTime = 0;

      this.walkoutGateway.emitProductDetected(idPanier, {
        success: false,
        status: 'low_confidence',
        message: 'Could not recognize product, please rescan',
      });
      return;
    }

    const best = valid[0];
    const state = this.sessions.get(idPanier);
    const now = Date.now();

    // ── Deduplication — ignore same product scanned within DEDUP_WINDOW_MS ──
    if (
      state &&
      state.lastScannedProduct === best.productName &&
      now - state.lastScannedTime < DEDUP_WINDOW_MS
    ) {
      this.logger.log(
        `Duplicate scan ignored: "${best.productName}" scanned ${now - state.lastScannedTime}ms ago`,
      );
      return;
    }

    // Update dedup state
    if (state) {
      state.lastScannedProduct = best.productName;
      state.lastScannedTime = now;
    }

    this.logger.log(
      `Best detection: productName=${best.productName} confidence=${best.confidence} for panier ${idPanier}`,
    );

    await this.addDetectedProduct(idPanier, best.productName, best.confidence);
  }

  // ─── Resolve product name → id, add to panier, notify tablet ────────────────

  private async addDetectedProduct(
    idPanier: string,
    productName: string,
    confidence: number,
  ): Promise<void> {
    try {
      const produit = await this.iotService.findProductByName(productName);

      if (!produit) {
        this.logger.warn(`Product not found by name: "${productName}"`);
        this.walkoutGateway.emitProductDetected(idPanier, {
          success: false,
          message: `Product "${productName}" not found in database`,
        });
        return;
      }

      const result = await this.iotService.addProductCvInternal({
        idPanier,
        idProduit: produit.idProduit,
        qte: 1,
        confidence,
        detectionMethod: DetectionMethod.CAMERA,
      });

      this.walkoutGateway.emitProductDetected(idPanier, {
        success: true,
        data: result,
      });
    } catch (error: any) {
      this.logger.error(
        `Failed to add product "${productName}" to panier ${idPanier}: ${error.message}`,
      );
      this.walkoutGateway.emitProductDetected(idPanier, {
        success: false,
        message: error.message,
      });
    }
  }

  // ─── Stability helper ────────────────────────────────────────────────────────

  private areFramesSimilar(a: Buffer, b: Buffer): boolean {
    if (a.length === 0 || b.length === 0) return false;

    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    return ratio > 0.92;
  }

  // ─── Session management ──────────────────────────────────────────────────────

  private getOrCreateSession(idPanier: string): SessionState {
    if (!this.sessions.has(idPanier)) {
      this.sessions.set(idPanier, {
        frameBuffer: [],
        lastFrame: null,
        stableCount: 0,
        lastSentTime: 0,
        lastScannedProduct: null,
        lastScannedTime: 0,
      });
    }
    return this.sessions.get(idPanier)!;
  }

  clearSession(idPanier: string): void {
    this.sessions.delete(idPanier);
    this.logger.log(`Session cleared for panier ${idPanier}`);
  }
  async handleDirectResult(
    idPanier: string,
    productName: string,
    confidence: number,
  ): Promise<{ status: string }> {
    const state = this.getOrCreateSession(idPanier);
    const now = Date.now();

    if (now - state.lastSentTime < COOLDOWN_MS) {
      return { status: 'cooldown' };
    }

    state.lastSentTime = now;

    // Dedup check
    if (
      state.lastScannedProduct === productName &&
      now - state.lastScannedTime < DEDUP_WINDOW_MS
    ) {
      this.logger.log(`Duplicate ignored: "${productName}"`);
      return { status: 'duplicate' };
    }

    state.lastScannedProduct = productName;
    state.lastScannedTime = now;

    // Fire and forget — same as before
    try {
  await this.addDetectedProduct(idPanier, productName, confidence);
} catch (err) {
  this.logger.error(`addDetectedProduct error: ${err}`);
  return { status: 'error' };
}
  return { status: 'processing' };
  }

  async handleRemoveEvent(
  idPanier: string,
  productName: string,
): Promise<{ success: boolean; message: string }> {
  try {
    const produit = await this.iotService.findProductByName(productName);
    if (!produit) {
      return { success: false, message: `Product not found` };
    }

    const result = await this.iotService.removeProductCvInternal({
      idPanier,
      idProduit: produit.idProduit,
    });

    // ✅ ADD THIS CHECK - handle undefined result
    if (!result) {
      this.logger.error(
        `removeProductCvInternal returned undefined for panier ${idPanier}, product ${productName}`,
      );
      return { success: false, message: 'Failed to remove product' };
    }

    if (result.success) {

      const state = this.getOrCreateSession(idPanier);
      state.lastSentTime = Date.now();
      state.lastScannedProduct = productName;
      state.lastScannedTime = Date.now();

      this.walkoutGateway.emitProductDetected(idPanier, {
        success: true,
        event: 'remove',
        data: result,
      });
      // Notify tracker of removal (so it doesn't re-fire)
      this.trackingClient
        .syncBasket(idPanier, productName, -1)
        .catch((err) => {
          // ✅ Log the error instead of silently failing
          this.logger.warn(
            `syncBasket failed for ${idPanier} | ${productName}: ${err}`,
          );
        });
    }

    return result;
  } catch (error: any) {
    this.logger.error(
      `handleRemoveEvent error for panier ${idPanier}, product ${productName}: ${error.message}`,
    );
    return { success: false, message: error.message };
  }
}
}
