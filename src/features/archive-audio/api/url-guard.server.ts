import 'server-only';
export { assertSafeExternalUrl } from '@/shared/lib/url/index.server';
export {
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
} from '../lib/url-validation';
