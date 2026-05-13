import { Injectable, Logger } from '@nestjs/common';
import { AiClientService } from '../ai-client.service';
import { WalkoutGateway } from '../walkout/walkout.gateway';
import { IotService } from '../iot.service';
import { DetectionMethod } from '../dto/add-product-cv.dto';

const CONFIDENCE_THRESHOLD = 0.85; // minimum confidence to accept detection
const COOLDOWN_MS = 3000;          // wait after successful scan before accepting new frames
const FRAMES_TO_SEND = 7;          // number of stable frames sent in parallel to HuggingFace
const DIFF_THRESHOLD = 15;         // max avg pixel diff (0-255) to consider two frames "stable"

interface SessionState {
  frameBuffer: Buffer[];
  lastFrame: Buffer | null;
  stableCount: number;
  lastSentTime: number;
}

@Injectable()
export class CvService {
  private readonly logger = new Logger(CvService.name);

  // one state entry per panier session
  private readonly sessions = new Map<string, SessionState>();

  constructor(
    private readonly aiClient: AiClientService,
    private readonly walkoutGateway: WalkoutGateway,
    private readonly iotService: IotService,
  ) {}

  // ─── Called by CvController on every frame from ESP32 ───────────────────────

  async handleFrame(idPanier: string, imageBuffer: Buffer): Promise<{ status: string }> {
    const state = this.getOrCreateSession(idPanier);
    const now = Date.now();

    // 1. Still in cooldown after last successful scan → drop frame silently
    if (now - state.lastSentTime < COOLDOWN_MS) {
      return { status: 'cooldown' };
    }

    // 2. Stability check — compare current frame to previous
    const isStable = state.lastFrame
      ? this.areFramesSimilar(state.lastFrame, imageBuffer)
      : false;

    if (isStable) {
      state.stableCount++;
      state.frameBuffer.push(imageBuffer);
    } else {
      // object moved or removed — reset buffer
      state.stableCount = 0;
      state.frameBuffer = [];
    }

    state.lastFrame = imageBuffer;

    // 3. Not enough stable frames yet — keep waiting
    if (state.stableCount < FRAMES_TO_SEND) {
      return { status: 'waiting' };
    }

    // 4. We have enough stable frames — grab the last FRAMES_TO_SEND and fire
    state.stableCount = 0;
    state.lastSentTime = now;

    const framesToDispatch = state.frameBuffer.slice(-FRAMES_TO_SEND);
    state.frameBuffer = [];

    // non-blocking — result is pushed via WebSocket, not returned as HTTP response
    this.dispatchFrames(idPanier, framesToDispatch).catch((err) =>
      this.logger.error(`dispatchFrames error for panier ${idPanier}: ${err}`),
    );

    return { status: 'processing' };
  }

  // ─── Send all frames in parallel, pick best confidence ──────────────────────

  private async dispatchFrames(idPanier: string, frames: Buffer[]): Promise<void> {
    this.logger.log(`Dispatching ${frames.length} frames in parallel for panier ${idPanier}`);

    const results = await Promise.allSettled(
      frames.map((frame) => this.aiClient.detectProduct(frame, idPanier)),
    );

    // keep only fulfilled + successful detections above threshold
    const valid = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => (r as PromiseFulfilledResult<any>).value)
      .filter((r) => r?.success && typeof r.confidence === 'number' && r.confidence >= CONFIDENCE_THRESHOLD)
      .sort((a, b) => b.confidence - a.confidence);

    if (!valid.length) {
      this.logger.warn(`Low confidence on all ${frames.length} frames for panier ${idPanier} — resetting cooldown`);

      // reset cooldown so next stable window can retry immediately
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
    this.logger.log(
      `Best detection: productId=${best.productId} confidence=${best.confidence} for panier ${idPanier}`,
    );

    // add product to panier and notify tablet
    await this.addDetectedProduct(idPanier, best.productName, best.confidence);
  }

  // ─── Add product to panier and push WebSocket event to tablet ───────────────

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
    this.logger.error(`Failed to add product "${productName}" to panier ${idPanier}: ${error.message}`);
    this.walkoutGateway.emitProductDetected(idPanier, {
      success: false,
      message: error.message,
    });
  }
}

  // ─── Stability helpers ───────────────────────────────────────────────────────

  /**
   * Compares two JPEG buffers by sampling every 10th byte of their raw data.
   * This is intentionally approximate and fast — good enough for motion detection.
   */
  private areFramesSimilar(a: Buffer, b: Buffer): boolean {
    const len = Math.min(a.length, b.length);
    if (len === 0) return false;

    let totalDiff = 0;
    const step = 10; // sample every 10 bytes for speed
    let samples = 0;

    for (let i = 0; i < len; i += step) {
      totalDiff += Math.abs(a[i] - b[i]);
      samples++;
    }

    const avgDiff = totalDiff / samples;
    return avgDiff < DIFF_THRESHOLD;
  }

  // ─── Session management ──────────────────────────────────────────────────────

  private getOrCreateSession(idPanier: string): SessionState {
    if (!this.sessions.has(idPanier)) {
      this.sessions.set(idPanier, {
        frameBuffer: [],
        lastFrame: null,
        stableCount: 0,
        lastSentTime: 0,
      });
    }
    return this.sessions.get(idPanier)!;
  }

  clearSession(idPanier: string): void {
    this.sessions.delete(idPanier);
    this.logger.log(`Session cleared for panier ${idPanier}`);
  }
}