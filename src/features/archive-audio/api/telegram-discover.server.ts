import 'server-only';
import { ARCHIVE_EXTERNAL_HOSTS, ARCHIVE_LIMITS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { parseTelegramUpdatesPayload } from '../lib/telegram-updates';
import type { DiscoveredTelegramChat } from '../model/types';

export async function discoverTelegramChatsUseCase(
  botToken: string,
): Promise<Result<DiscoveredTelegramChat[], AppError>> {
  const url = new URL(`${ARCHIVE_EXTERNAL_HOSTS.TELEGRAM_API_BASE}/bot${botToken}/getUpdates`);
  url.searchParams.set('limit', '50');
  url.searchParams.set(
    'allowed_updates',
    JSON.stringify(['message', 'edited_message', 'channel_post', 'my_chat_member']),
  );

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: unknown;
      description?: unknown;
    } | null;

    if (!response.ok || !data || data.ok !== true) {
      const msg =
        typeof data?.description === 'string'
          ? `Telegram API rejected token: ${data.description}`
          : 'Failed to inspect Telegram bot updates.';
      return err(appError(ERROR_CODES.ARCHIVE_DELIVERY_FAILED, msg, 400));
    }

    return ok(parseTelegramUpdatesPayload(data));
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
        error instanceof Error ? error.message : 'Telegram discovery failed.',
        502,
      ),
    );
  }
}
