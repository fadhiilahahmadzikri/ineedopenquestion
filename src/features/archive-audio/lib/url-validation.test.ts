import { describe, expect, it } from 'vitest';
import {
  isPrivateOrReservedIp,
  maskDiscordWebhookUrl,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
  parsePublicHttpsUrl,
} from './url-validation';

describe('archive webhook URL & SSRF validation', () => {
  it('blocks private, loopback, link-local, and non-https targets', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.20.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('162.159.135.232')).toBe(false);

    expect(parsePublicHttpsUrl('http://discord.com/api/webhooks/1/a').ok).toBe(false);
    expect(parsePublicHttpsUrl('https://localhost/hook').ok).toBe(false);
    expect(parsePublicHttpsUrl('https://127.0.0.1/hook').ok).toBe(false);
    expect(parsePublicHttpsUrl('https://user:pass@example.com/hook').ok).toBe(false);
    expect(parsePublicHttpsUrl('https://hooks.example.com/archive').ok).toBe(true);
  });

  it('validates and masks official Discord webhook URLs only', () => {
    const valid = parseDiscordWebhookUrl(
      'https://discord.com/api/webhooks/123456789012345678/AbCdEfGhIjKlMnOpQrStUvWxYz',
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(maskDiscordWebhookUrl(valid.value)).toBe(
        'https://discord.com/api/webhooks/1234…78/****',
      );
    }

    expect(
      parseDiscordWebhookUrl('https://evil.example.com/api/webhooks/123456789/abcdef').ok,
    ).toBe(false);
    expect(parseDiscordWebhookUrl('https://discord.com/channels/1/2').ok).toBe(false);
  });

  it('masks Telegram chat IDs cleanly', () => {
    expect(maskTelegramTarget('-1001234567890', 42)).toBe('chat -100…890 (topic 42)');
  });
});
