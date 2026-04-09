import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '../prisma.client';
import { SendChatDto } from './dto/send-chat.dto';
import { toChatMessageResponse, toChatSessionResponse } from './mappers/chat.mapper';

@Injectable()
export class ChatService {
  private readonly prisma = prisma;

  private async ensureUser(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
    });
    if (!user) throw new ForbiddenException('User not found');
  }

  private async getSessionForUser(userId: string, sessionId: string) {
    const session = await this.prisma.chatSession.findFirst({
      where: { idSession: sessionId, idUtilisateur: userId },
    });
    if (!session) throw new NotFoundException('Session not found');``
    return session;
  }

  async send(userId: string, dto: SendChatDto) {
    await this.ensureUser(userId);

    let sessionId = dto.sessionId;

    if (!sessionId) {
      const title = dto.message.slice(0, 40);
      const session = await this.prisma.chatSession.create({
        data: { idUtilisateur: userId, title },
      });
      sessionId = session.idSession;
    } else {
      await this.getSessionForUser(userId, sessionId);
    }

    await this.prisma.chatMessage.create({
      data: { idSession: sessionId, role: 'user', content: dto.message },
    });

    const history = await this.prisma.chatMessage.findMany({
      where: { idSession: sessionId },
      orderBy: { createdAt: 'asc' },
      take: 30,
    });

    const systemPrompt = (process.env.CHATBOT_SYSTEM_PROMPT ?? '').replace(/\\n/g, '\n');

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ];

    const body = {
      model: process.env.CHATBOT_MODEL ?? 'llama-3.3-70b-versatile',
      messages,
      temperature: 0.7,
      max_tokens: 1500,
      top_p: 0.9,
    };

    const res = await fetch(process.env.CHATBOT_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Chatbot error: ${res.status} ${err}`);
    }

    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content ?? '...';

    await this.prisma.chatMessage.create({
      data: { idSession: sessionId, role: 'assistant', content: reply },
    });

    await this.prisma.chatSession.update({
      where: { idSession: sessionId },
      data: { updatedAt: new Date() },
    });

    return { reply, sessionId };
  }

  async listSessions(userId: string) {
    await this.ensureUser(userId);
    const sessions = await this.prisma.chatSession.findMany({
      where: { idUtilisateur: userId },
      orderBy: { updatedAt: 'desc' },
    });
    return sessions.map(toChatSessionResponse);
  }

  async getHistory(userId: string, sessionId: string) {
    await this.getSessionForUser(userId, sessionId);
    const messages = await this.prisma.chatMessage.findMany({
      where: { idSession: sessionId },
      orderBy: { createdAt: 'asc' },
    });
    return messages.map(toChatMessageResponse);
  }

  async getLatestHistory(userId: string) {
    await this.ensureUser(userId);
    const session = await this.prisma.chatSession.findFirst({
      where: { idUtilisateur: userId },
      orderBy: { updatedAt: 'desc' },
    });
    if (!session) return { sessionId: null, messages: [] };

    const messages = await this.prisma.chatMessage.findMany({
      where: { idSession: session.idSession },
      orderBy: { createdAt: 'asc' },
    });

    return {
      sessionId: session.idSession,
      messages: messages.map(toChatMessageResponse),
    };
  }

  async deleteSession(userId: string, sessionId: string) {
    await this.getSessionForUser(userId, sessionId);
    await this.prisma.chatSession.delete({ where: { idSession: sessionId } });
    return { message: 'Session deleted' };
  }
}
