import 'server-only';
export { assertSafeExternalUrl } from '@/shared/lib/url/index.server';
export {
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskGoogleDriveTarget,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
} from '../lib/url-validation';
