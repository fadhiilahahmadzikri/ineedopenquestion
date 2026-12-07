import { ARCHIVE_EXTERNAL_HOSTS, ARCHIVE_LIMITS, HTTP_HEADERS, MIME_TYPES } from '@/shared/config';
import { postWithRetry } from './http-retry';
import type { ArchiveTransport, ZipPartPayload } from './transport.interface';

function validateTelegramResponse(body: unknown): string | null {
  if (!body || typeof body !== 'object') {
    return 'Invalid Telegram API JSON response.';
  }
  const obj = body as { ok?: unknown; description?: unknown };
  if (obj.ok !== true) {
    return typeof obj.description === 'string'
      ? `Telegram error: ${obj.description}`
      : 'Telegram API rejected request.';
  }
  return null;
}

export class TelegramBotTransport implements ArchiveTransport {
  readonly platform = 'telegram_bot' as const;
  readonly maxPartBytes = ARCHIVE_LIMITS.PLATFORMS.telegram_bot.maxPartBytes;

  constructor(
    private readonly botToken: string,
    private readonly chatId: string,
    private readonly threadId?: number,
  ) {}

  async sendTestPing(): Promise<void> {
    const url = `${ARCHIVE_EXTERNAL_HOSTS.TELEGRAM_API_BASE}/bot${this.botToken}/sendMessage`;
    const body: Record<string, unknown> = {
      chat_id: this.chatId,
      text: ARCHIVE_LIMITS.TEST_PING_TEXT,
    };
    if (this.threadId) body.message_thread_id = this.threadId;

    await postWithRetry(
      url,
      () => ({
        method: 'POST',
        headers: { [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.JSON },
        body: JSON.stringify(body),
      }),
      validateTelegramResponse,
    );
  }

  async sendZipPart(part: ZipPartPayload): Promise<void> {
    const url = `${ARCHIVE_EXTERNAL_HOSTS.TELEGRAM_API_BASE}/bot${this.botToken}/sendDocument`;
    await postWithRetry(
      url,
      () => {
        const form = new FormData();
        form.append('chat_id', this.chatId);
        if (this.threadId) {
          form.append('message_thread_id', String(this.threadId));
        }
        form.append('caption', part.summaryText.slice(0, 1000));
        form.append('document', new Blob([part.zipBytes], { type: MIME_TYPES.ZIP }), part.filename);
        return {
          method: 'POST',
          body: form,
        };
      },
      validateTelegramResponse,
    );
  }
}
