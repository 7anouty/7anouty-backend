import { UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { RoleUtilisateur } from '@prisma/client';
import { Server, Socket } from 'socket.io';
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
    origin: "*",
  },
})
export class WalkoutGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    console.log('[WS] Client connected:', client.id);
  }

  handleDisconnect(client: Socket) {
    console.log('[WS] Client disconnected:', client.id);
  }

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
    console.log('[WS] Subscribing to:', dto.idCaddie);

    await client.join(this.getRoom(dto.idCaddie));

    return {
      event: 'walkout.subscribed',
      data: {
        idCaddie: dto.idCaddie,
        message: 'Subscribed (no auth)',
      },
    };
  }

  emitWalkoutSuccess(
    idCaddie: string,
    payload: {
      message: string;
      data: unknown;
    },
  ) {
    this.server.to(this.getRoom(idCaddie)).emit('walkout.result', {
      status: 'success',
      idCaddie,
      message: payload.message,
      data: payload.data,
      emittedAt: new Date().toISOString(),
    });
  }

  emitWalkoutFailure(idCaddie: string, message: string) {
    this.server.to(this.getRoom(idCaddie)).emit('walkout.result', {
      status: 'failed',
      idCaddie,
      message,
      emittedAt: new Date().toISOString(),
    });
  }

    emitProductDetected(idCaddie: string, payload: any) {
    this.server.to(idCaddie).emit('cv:result', payload);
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
    if (!authorization) {
      return undefined;
    }

    const value = Array.isArray(authorization)
      ? authorization[0]
      : authorization;
    if (!value?.startsWith('Bearer ')) {
      return undefined;
    }

    return value.slice('Bearer '.length);
  }

  private getRoom(idCaddie: string) {
    return `walkout:${idCaddie}`;
  }
}
