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
  cors: { origin: true, credentials: true },
})
export class WalkoutGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    // ✅ No auth check for now
    console.log('[WS] Client connected:', client.id);
  }

  @SubscribeMessage('walkout.subscribe')
  async subscribeToWalkout(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: SubscribeWalkoutDto,
  ) {
    // ✅ Skip JWT + DB checks, just join the room
    console.log(`[WS] Client ${client.id} subscribing to cart:`, dto.idCaddie);
    await client.join(this.getRoom(dto.idCaddie));

    return {
      event: 'walkout.subscribed',
      data: {
        idCaddie: dto.idCaddie,
        message: 'Subscribed (no-auth mode)',
      },
    };
  }

  // emitWalkoutSuccess / emitWalkoutFailure unchanged...

  private getRoom(idCaddie: string) {
    return `walkout:${idCaddie}`;
  }
}
