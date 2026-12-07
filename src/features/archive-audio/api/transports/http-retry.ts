import { ARCHIVE_LIMITS } from '@/shared/config';

export async function postWithRetry(
  url: string,
  buildInit: () => RequestInit,
  validateJson?: (body: unknown) => string | null,
): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= ARCHIVE_LIMITS.MAX_RETRY_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...buildInit(),
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      });

      const text = await response.text().catch(() => '');
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt < ARCHIVE_LIMITS.MAX_RETRY_ATTEMPTS) {
          const retryHeader = response.headers.get('retry-after');
          const parsedSeconds = retryHeader ? Number.parseFloat(retryHeader) : Number.NaN;
          const retryAfterMs = Number.isFinite(parsedSeconds)
            ? Math.min(10_000, Math.max(500, Math.round(parsedSeconds * 1000)))
            : 1500 * (attempt + 1);
          await new Promise((r) => setTimeout(r, retryAfterMs));
          continue;
        }
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 200) || response.statusText}`);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 200) || response.statusText}`);
      }

      if (validateJson) {
        const errMsg = validateJson(parsed);
        if (errMsg) {
          throw new Error(errMsg);
        }
      }
      return;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const isTimeoutOrNet =
        lastError.name === 'TimeoutError' ||
        lastError.name === 'AbortError' ||
        lastError instanceof TypeError;
      if (!isTimeoutOrNet || attempt >= ARCHIVE_LIMITS.MAX_RETRY_ATTEMPTS) {
        throw lastError;
      }
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }

  throw lastError ?? new Error('Webhook request failed.');
}
