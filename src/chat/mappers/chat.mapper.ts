import { ChatMessageResponseDto } from '../dto/chat-message-response.dto';
import { ChatSessionResponseDto } from '../dto/chat-session-response.dto';

export function toChatSessionResponse(s: {
  idSession: string;
  title: string | null;
  updatedAt: Date;
}): ChatSessionResponseDto {
  return {
    idSession: s.idSession,
    title: s.title,
    updatedAt: s.updatedAt,
  };
}

export function toChatMessageResponse(m: {
  idMessage: string;
  role: string;
  content: string;
  createdAt: Date;
}): ChatMessageResponseDto {
  return {
    idMessage: m.idMessage,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt,
  };
}
