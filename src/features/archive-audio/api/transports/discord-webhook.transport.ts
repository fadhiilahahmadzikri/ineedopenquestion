import { ARCHIVE_LIMITS, HTTP_HEADERS, MIME_TYPES } from '@/shared/config';
import { assertSafeExternalUrl, parseDiscordWebhookUrl } from '../url-guard.server';
import { postWithRetry } from './http-retry';
import type { ArchiveTransport, ZipPartPayload } from './transport.interface';

export class DiscordWebhookTransport implements ArchiveTransport {
  readonly platform = 'discord_webhook' as const;
  readonly maxPartBytes = ARCHIVE_LIMITS.PLATFORMS.discord_webhook.maxPartBytes;

  constructor(
    private readonly webhookUrl: string,
    private readonly username?: string,
  ) {}

  private async resolveEndpoint(): Promise<string> {
    const parsed = parseDiscordWebhookUrl(this.webhookUrl);
    if (!parsed.ok) {
      throw new Error(parsed.error.message);
    }
    const safeRes = await assertSafeExternalUrl(parsed.value.toString());
    if (!safeRes.ok) {
      throw new Error(safeRes.error.message);
    }
    const url = new URL(safeRes.value.toString());
    url.searchParams.set('wait', 'true');
    return url.toString();
  }

  async sendTestPing(): Promise<void> {
    const endpoint = await this.resolveEndpoint();
    const payload: Record<string, unknown> = {
      content: ARCHIVE_LIMITS.TEST_PING_TEXT,
    };
    if (this.username) payload.username = this.username;

    await postWithRetry(endpoint, () => ({
      method: 'POST',
      headers: { [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.JSON },
      body: JSON.stringify(payload),
    }));
  }

  async sendZipPart(part: ZipPartPayload): Promise<void> {
    const endpoint = await this.resolveEndpoint();
    await postWithRetry(endpoint, () => {
      const form = new FormData();
      const payload: Record<string, unknown> = {
        content: part.summaryText.slice(0, 1900),
      };
      if (this.username) payload.username = this.username;
      form.append('payload_json', JSON.stringify(payload));
      form.append('files[0]', new Blob([part.zipBytes], { type: MIME_TYPES.ZIP }), part.filename);
      return {
        method: 'POST',
        body: form,
      };
    });
  }
}
