import { Injectable } from '@nestjs/common';
import { PaymentsService } from '../../payments/payments.service';

@Injectable()
export class WalkoutService {
  constructor(private readonly paymentsService: PaymentsService) {}

  async processWalkout(idCaddie: string) {
    return this.paymentsService.processWalkoutWithWallet(idCaddie);
  }
}
