import { Order } from '@prisma/client';
import { OrderResponseDto } from '../dto/order-response.dto';

export function toOrderResponse(order: Order): OrderResponseDto {
  return {
    idOrder: order.idOrder,
    idClient: order.idClient,
    idPanier: order.idPanier,
    montant: order.montant,
    statut: order.statut,
    chargilyCheckoutId: order.chargilyCheckoutId,
    chargilyCheckoutUrl: order.chargilyCheckoutUrl,
    chargilyPaymentId: order.chargilyPaymentId,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}