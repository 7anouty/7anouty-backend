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

  triggerTestWalkout(idCaddie: string) {
    this.walkoutGateway.emitWalkoutSuccess(idCaddie, {
      message: 'Test walkout triggered',
      data: {
        idRecu: 'recu-test-001',
        numRecu: 'NUM-001',
        prix_total: 1250.75,
        savings: 120.0,
        methodeDePaiement: 'CARTE',
        dateR: new Date().toISOString(),
      },
    });

    return { ok: true, idCaddie };
  }
}
