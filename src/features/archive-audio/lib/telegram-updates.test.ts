import { describe, expect, it } from 'vitest';
import { parseTelegramUpdatesPayload } from './telegram-updates';

describe('Telegram getUpdates parser', () => {
  it('extracts and deduplicates private, group, forum topic, and channel updates', () => {
    const chats = parseTelegramUpdatesPayload({
      ok: true,
      result: [
        {
          update_id: 1,
          message: {
            chat: { id: 11223344, type: 'private', first_name: 'Zikri', username: 'zeex' },
            text: '/start',
          },
        },
        {
          update_id: 2,
          message: {
            chat: { id: -10099887766, type: 'supergroup', title: 'Arsip Wawancara' },
            message_thread_id: 77,
            text: 'tes',
          },
        },
        {
          update_id: 3,
          edited_message: {
            chat: { id: -10099887766, type: 'supergroup', title: 'Arsip Wawancara' },
            message_thread_id: 77,
          },
        },
        {
          update_id: 4,
          my_chat_member: {
            chat: { id: -445566, type: 'group', title: 'Grup Riset' },
          },
        },
      ],
    });

    expect(chats).toEqual([
      {
        chatId: '11223344',
        chatType: 'private',
        title: 'Zikri',
        username: 'zeex',
        threadId: null,
      },
      {
        chatId: '-10099887766',
        chatType: 'supergroup',
        title: 'Arsip Wawancara',
        username: null,
        threadId: 77,
      },
      {
        chatId: '-445566',
        chatType: 'group',
        title: 'Grup Riset',
        username: null,
        threadId: null,
      },
    ]);
  });

  it('returns empty list on non-ok payload', () => {
    expect(parseTelegramUpdatesPayload({ ok: false, result: [] })).toEqual([]);
  });
});
