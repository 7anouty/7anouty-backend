import { Body, Controller, Delete, Get, Param, Post, Req, Res, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { sendResponse } from '../utils/response';
import { ChatService } from './chat.service';
import { SendChatDto } from './dto/send-chat.dto';
import { SkipThrottle } from '@nestjs/throttler';

type AuthenticatedRequest = Request & { user: { sub: string } };

@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @SkipThrottle()
  @Post()
  @ApiOperation({ summary: 'Send message to chatbot' })
  async send(@Req() req: AuthenticatedRequest, @Body() dto: SendChatDto, @Res() res: Response) {
    const data = await this.chatService.send(req.user.sub, dto);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get('sessions')
  @ApiOperation({ summary: 'List chat sessions' })
  async sessions(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.chatService.listSessions(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get('history')
  @ApiOperation({ summary: 'Latest chat history' })
  async latest(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.chatService.getLatestHistory(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Get('sessions/:id/messages')
  @ApiOperation({ summary: 'Messages of a session' })
  async history(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Res() res: Response) {
    const data = await this.chatService.getHistory(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @SkipThrottle()
  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Delete session' })
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Res() res: Response) {
    const data = await this.chatService.deleteSession(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }
}
