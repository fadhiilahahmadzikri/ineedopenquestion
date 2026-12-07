import type { DiscoveredTelegramChat } from '../model/types';

interface RawTelegramChat {
  id?: number | string;
  type?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface RawTelegramMessageLike {
  chat?: RawTelegramChat;
  message_thread_id?: number;
}

interface RawTelegramUpdate {
  message?: RawTelegramMessageLike;
  edited_message?: RawTelegramMessageLike;
  channel_post?: RawTelegramMessageLike;
  my_chat_member?: { chat?: RawTelegramChat };
}

function normalizeChatType(rawType?: string): DiscoveredTelegramChat['chatType'] {
  if (
    rawType === 'private' ||
    rawType === 'group' ||
    rawType === 'supergroup' ||
    rawType === 'channel'
  ) {
    return rawType;
  }
  return 'unknown';
}

function resolveChatTitle(chat: RawTelegramChat): string {
  if (chat.title && chat.title.trim().length > 0) return chat.title.trim();
  const fullName = [chat.first_name, chat.last_name].filter(Boolean).join(' ').trim();
  if (fullName.length > 0) return fullName;
  if (chat.username) return `@${chat.username}`;
  return String(chat.id ?? 'Unknown Chat');
}

export function parseTelegramUpdatesPayload(payload: unknown): DiscoveredTelegramChat[] {
  if (!payload || typeof payload !== 'object') return [];
  const raw = payload as { ok?: unknown; result?: unknown };
  if (raw.ok !== true || !Array.isArray(raw.result)) {
    return [];
  }

  const seen = new Map<string, DiscoveredTelegramChat>();

  for (const item of raw.result as RawTelegramUpdate[]) {
    const msg = item.message ?? item.edited_message ?? item.channel_post;
    const chat = msg?.chat ?? item.my_chat_member?.chat;
    if (!chat || (typeof chat.id !== 'number' && typeof chat.id !== 'string')) continue;

    const chatId = String(chat.id);
    const threadId = typeof msg?.message_thread_id === 'number' ? msg.message_thread_id : null;
    const key = `${chatId}:${threadId ?? 'root'}`;

    seen.set(key, {
      chatId,
      chatType: normalizeChatType(chat.type),
      title: resolveChatTitle(chat),
      username: typeof chat.username === 'string' ? chat.username : null,
      threadId,
    });
  }

  return [...seen.values()];
}
