import 'server-only';
import { decryptArchiveSecret } from '@/shared/lib/crypto';
import type { ArchiveDestinationConfig, MaskedDestinationMeta } from '../model/types';

export function extractSafeDestinationMeta(
  config: ArchiveDestinationConfig,
): MaskedDestinationMeta {
  switch (config.platform) {
    case 'discord_webhook':
      return config.username ? { username: config.username } : {};
    case 'telegram_bot':
      return {
        ...(config.chatId ? { chatId: config.chatId } : {}),
        ...(config.threadId !== undefined ? { threadId: config.threadId } : {}),
      };
    case 'generic_webhook': {
      try {
        return config.url ? { urlHost: new URL(config.url).hostname } : {};
      } catch {
        return {};
      }
    }
    case 'google_drive':
      return {
        ...(config.folderName ? { folderName: config.folderName } : {}),
        ...(config.accountEmail ? { accountEmail: config.accountEmail } : {}),
      };
  }
}

export function readDestinationHealthAndMeta(encryptedConfig: string): {
  credentialHealthy: boolean;
  meta?: MaskedDestinationMeta;
} {
  try {
    const parsed = JSON.parse(decryptArchiveSecret(encryptedConfig)) as ArchiveDestinationConfig;
    return { credentialHealthy: true, meta: extractSafeDestinationMeta(parsed) };
  } catch {
    return { credentialHealthy: false };
  }
}
