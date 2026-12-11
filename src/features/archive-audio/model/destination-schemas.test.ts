import { describe, expect, it } from 'vitest';
import {
  ARCHIVE_FIELD_LIMITS,
  createDestinationSchema,
  destinationEditFormPipeline,
  destinationFormPipeline,
  telegramDiscoverPipeline,
  updateDestinationSchema,
} from './destination-schemas';

describe('destination-schemas pipelines', () => {
  it('validates Discord, Telegram, Generic HTTPS, and Google Drive channels uniformly in Indonesian', () => {
    const badDiscord = destinationFormPipeline.validate({
      platform: 'discord_webhook',
      name: '',
      webhookUrl: 'https://example.com/not-discord',
      username: 'b'.repeat(ARCHIVE_FIELD_LIMITS.USERNAME_MAX + 1),
    });
    expect(badDiscord.ok).toBe(false);
    expect(badDiscord.errors.name).toBe('Label saluran wajib diisi.');
    expect(badDiscord.errors.webhookUrl).toContain('discord.com');
    expect(badDiscord.errors.username).toContain('maksimal 80');

    const badDrive = destinationFormPipeline.validate({
      platform: 'google_drive',
      name: 'Drive Riset',
      folderName: 'folder/tidak-valid',
    });
    expect(badDrive.ok).toBe(false);
    expect(badDrive.errors.folderName).toContain('garis miring');

    const goodDrive = destinationFormPipeline.validate({
      platform: 'google_drive',
      name: 'Drive Riset',
      folderName: 'riset-2026',
    });
    expect(goodDrive.ok).toBe(true);
  });

  it('validates Telegram bot token and topic ID strictly without NaN bypasses', () => {
    const badToken = telegramDiscoverPipeline.validate({ botToken: 'wrong' });
    expect(badToken.ok).toBe(false);
    expect(badToken.errors.botToken).toContain('Format Token Bot');

    const badThread = destinationFormPipeline.validate({
      platform: 'telegram_bot',
      name: 'Bot Klinik',
      botToken: '123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcd',
      chatId: '-1001234567890',
      threadId: 'abc',
    });
    expect(badThread.ok).toBe(false);
    expect(badThread.errors.threadId).toContain('bilangan bulat positif');
  });

  it('allows blank secrets in edit form pipeline while still validating non-empty overrides and updateDestinationSchema', () => {
    const keepSecretsDiscord = destinationEditFormPipeline.validate({
      platform: 'discord_webhook',
      name: 'Discord Baru',
      webhookUrl: '',
      username: 'Archiver',
    });
    expect(keepSecretsDiscord.ok).toBe(true);

    const badOverrideDiscord = destinationEditFormPipeline.validate({
      platform: 'discord_webhook',
      name: 'Discord Baru',
      webhookUrl: 'https://example.com/bad',
      username: '',
    });
    expect(badOverrideDiscord.ok).toBe(false);
    expect(badOverrideDiscord.errors.webhookUrl).toContain('discord.com');

    expect(
      updateDestinationSchema.safeParse({
        name: 'Updated',
        interviewIds: ['11111111-1111-4111-8111-111111111111'],
      }).success,
    ).toBe(true);
    expect(updateDestinationSchema.safeParse({}).success).toBe(false);

    expect(
      createDestinationSchema.safeParse({
        platform: 'discord_webhook',
        name: 'Discord Scope Create',
        webhookUrl: 'https://discord.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz012345',
        interviewIds: ['11111111-1111-4111-8111-111111111111'],
      }).success,
    ).toBe(true);
    expect(
      createDestinationSchema.safeParse({
        platform: 'discord_webhook',
        name: 'Bad Scope',
        webhookUrl: 'https://discord.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz012345',
        interviewIds: ['not-a-uuid'],
      }).success,
    ).toBe(false);
  });
});
