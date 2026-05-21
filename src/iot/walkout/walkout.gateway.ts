import { UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { RoleUtilisateur } from '@prisma/client';
import { Server, Socket } from 'socket.io';
// hello
import { prisma } from '../../prisma.client';
import { SubscribeWalkoutDto } from './dto/subscribe-walkout.dto';

type JwtPayload = {
  sub: string;
  email: string;
  role: RoleUtilisateur;
};

@WebSocketGateway({
  namespace: '/walkout',
  cors: {
    origin: '*',
  },
})
export class WalkoutGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    console.log('[WS] Client connected:', client.id);
  }

  handleDisconnect(client: Socket) {
    console.log('[WS] Client disconnected:', client.id);
  }

  // ─── Walkout subscription (caddie room) ──────────────────────────────────────

  @SubscribeMessage('walkout.subscribe')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async subscribeToWalkout(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SubscribeWalkoutDto,
  ) {
    const room = this.getCaddieRoom(dto.idCaddie);
    await client.join(room);
    console.log(`[WS] Client ${client.id} joined caddie room: ${room}`);

    return {
      event: 'walkout.subscribed',
      data: {
        idCaddie: dto.idCaddie,
        message: 'Subscribed to caddie room',
      },
    };
  }

  // ─── CV subscription (panier room) ───────────────────────────────────────────
  //
  // The tablet joins this room so it receives product:detected events
  // whenever the ESP32 camera successfully scans a product.

  @SubscribeMessage('cv.subscribe')
  async subscribeToCv(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { idPanier: string },
  ) {
    if (!data?.idPanier) {
      console.warn('[WS] cv.subscribe missing idPanier');
      return { event: 'cv.subscribed', data: { error: 'Missing idPanier' } };
    }

    const room = this.getPanierRoom(data.idPanier);
    await client.join(room);
    console.log(`[WS] Client ${client.id} joined panier room: ${room}`);

    return {
      event: 'cv.subscribed',
      data: {
        idPanier: data.idPanier,
        message: 'Subscribed to CV scan room',
      },
    };
  }
  @SubscribeMessage('checkout.subscribe')
  async subscribeToCheckout(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { idPanier: string },
  ) {
    if (!data?.idPanier) {
      console.warn('[WS] checkout.subscribe missing idPanier');
      return {
        event: 'checkout.subscribed',
        data: { error: 'Missing idPanier' },
      };
    }

    const room = this.getPanierCheckoutRoom(data.idPanier);
    await client.join(room);
    console.log(`[WS] Client ${client.id} joined checkout room: ${room}`);

    return {
      event: 'checkout.subscribed',
      data: {
        idPanier: data.idPanier,
        message: 'Subscribed to checkout notifications',
      },
    };
  }

  // ─── Emit methods ─────────────────────────────────────────────────────────────

  emitWalkoutSuccess(
    idCaddie: string,
    payload: { message: string; data: unknown },
  ) {
    this.server.to(this.getCaddieRoom(idCaddie)).emit('walkout.result', {
      status: 'success',
      idCaddie,
      message: payload.message,
      data: payload.data,
      emittedAt: new Date().toISOString(),
    });
  }

  emitWalkoutFailure(idCaddie: string, message: string) {
    this.server.to(this.getCaddieRoom(idCaddie)).emit('walkout.result', {
      status: 'failed',
      idCaddie,
      message,
      emittedAt: new Date().toISOString(),
    });
  }
  emitCheckoutSuccess(
    idPanier: string,
    payload: { message: string; data: unknown },
  ) {
    this.server
      .to(this.getPanierCheckoutRoom(idPanier))
      .emit('walkout.result', {
        status: 'success',
        idPanier,
        message: payload.message,
        data: payload.data,
        emittedAt: new Date().toISOString(),
      });
  }

  emitCheckoutFailure(idPanier: string, message: string) {
    this.server
      .to(this.getPanierCheckoutRoom(idPanier))
      .emit('walkout.result', {
        status: 'failed',
        idPanier,
        message,
        emittedAt: new Date().toISOString(),
      });
  }

  // Called by CvService after a successful product scan.
  // Pushes to the panier room — the tablet is subscribed via cv.subscribe.
  emitProductDetected(idPanier: string, payload: any) {
    const room = this.getPanierRoom(idPanier);
    console.log(`[WS] Emitting product:detected to room: ${room}`);
    this.server.to(room).emit('product:detected', payload);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────────

  private getCaddieRoom(idCaddie: string) {
    return `walkout:${idCaddie}`;
  }

  private getPanierRoom(idPanier: string) {
    return `cv:${idPanier}`;
  }

  private getPanierCheckoutRoom(idPanier: string) {
    return `checkout:${idPanier}`;
  }

  private extractPayload(client: Socket): JwtPayload {
    const rawToken =
      (client.handshake.auth?.token as string | undefined) ??
      this.getBearerToken(client.handshake.headers.authorization);

    if (!rawToken) {
      throw new WsException('Missing websocket auth token');
    }

    try {
      return this.jwtService.verify<JwtPayload>(rawToken, {
        secret: process.env.JWT_SECRET || 'jwtSecretKeyyy',
      });
    } catch {
      throw new WsException('Invalid websocket auth token');
    }
  }

  private getBearerToken(authorization?: string | string[]) {
    if (!authorization) return undefined;
    const value = Array.isArray(authorization)
      ? authorization[0]
      : authorization;
    if (!value?.startsWith('Bearer ')) return undefined;
    return value.slice('Bearer '.length);
  }
}
