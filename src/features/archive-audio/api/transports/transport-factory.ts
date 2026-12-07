import type { ArchiveDestinationConfig, ArchivePlatform } from '../../model/types';
import { DiscordWebhookTransport } from './discord-webhook.transport';
import { GenericWebhookTransport } from './generic-webhook.transport';
import { TelegramBotTransport } from './telegram-bot.transport';
import type { ArchiveTransport } from './transport.interface';

type TransportFactories = {
  [K in ArchivePlatform]: (
    config: Extract<ArchiveDestinationConfig, { platform: K }>,
  ) => ArchiveTransport;
};

const TRANSPORT_FACTORIES: TransportFactories = {
  discord_webhook: (config) => new DiscordWebhookTransport(config.webhookUrl, config.username),
  telegram_bot: (config) =>
    new TelegramBotTransport(config.botToken, config.chatId, config.threadId),
  generic_webhook: (config) => new GenericWebhookTransport(config.url, config.authHeader),
};

export function createArchiveTransport(config: ArchiveDestinationConfig): ArchiveTransport {
  switch (config.platform) {
    case 'discord_webhook':
      return TRANSPORT_FACTORIES.discord_webhook(config);
    case 'telegram_bot':
      return TRANSPORT_FACTORIES.telegram_bot(config);
    case 'generic_webhook':
      return TRANSPORT_FACTORIES.generic_webhook(config);
  }
}
