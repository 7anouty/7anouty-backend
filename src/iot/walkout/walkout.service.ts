import { Injectable } from '@nestjs/common';
import { PaymentsService } from '../../payments/payments.service';
import { WalkoutGateway } from './walkout.gateway';

@Injectable()
export class WalkoutService {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly walkoutGateway: WalkoutGateway,
  ) {}

  async processWalkout(idCaddie: string) {
    try {
      const result = await this.paymentsService.processWalkoutWithWallet(idCaddie);
      console.log("[WS BACKEND] emitting success for:", idCaddie);
      this.walkoutGateway.emitWalkoutSuccess(idCaddie, {
        message: result.message,
        data: result.data,
      });

      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Walkout payment failed';

      this.walkoutGateway.emitWalkoutFailure(idCaddie, message);
      throw error;
    }
  }
}