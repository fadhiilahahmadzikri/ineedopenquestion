import { ARCHIVE_LIMITS, HTTP_HEADERS, MIME_TYPES } from '@/shared/config';
import { assertSafeExternalUrl } from '../url-guard.server';
import { postWithRetry } from './http-retry';
import type { ArchiveTransport, ZipPartPayload } from './transport.interface';

export class GenericWebhookTransport implements ArchiveTransport {
  readonly platform = 'generic_webhook' as const;
  readonly maxPartBytes = ARCHIVE_LIMITS.PLATFORMS.generic_webhook.maxPartBytes;

  constructor(
    private readonly targetUrl: string,
    private readonly authHeader?: string,
  ) {}

  private async resolveSafeUrl(): Promise<string> {
    const safeRes = await assertSafeExternalUrl(this.targetUrl);
    if (!safeRes.ok) {
      throw new Error(safeRes.error.message);
    }
    return safeRes.value.toString();
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = { ...extra };
    if (this.authHeader) {
      headers[HTTP_HEADERS.AUTHORIZATION] = this.authHeader;
    }
    return headers;
  }

  async sendTestPing(): Promise<void> {
    const endpoint = await this.resolveSafeUrl();
    await postWithRetry(endpoint, () => ({
      method: 'POST',
      headers: this.buildHeaders({ [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.JSON }),
      body: JSON.stringify({ event: 'archive.test_ping', message: ARCHIVE_LIMITS.TEST_PING_TEXT }),
    }));
  }

  async sendZipPart(part: ZipPartPayload): Promise<void> {
    const endpoint = await this.resolveSafeUrl();
    await postWithRetry(endpoint, () => {
      const form = new FormData();
      form.append('metadata', JSON.stringify(part.metadataJson));
      form.append('file', new Blob([part.zipBytes], { type: MIME_TYPES.ZIP }), part.filename);
      return {
        method: 'POST',
        headers: this.buildHeaders(),
        body: form,
      };
    });
  }
}
