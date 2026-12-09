import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

let mockEnvMode: 'provider' | 'noop' = 'noop';
let mockApiKey: string | undefined;

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    SHARE_EMAIL_MODE: mockEnvMode,
    EMAIL_PROVIDER_API_KEY: mockApiKey,
    EMAIL_FROM: 'open-question <noreply@openquestion.my.id>',
  }),
}));

import { buildShareNotificationEmail, createShareNotifierFromEnv } from './share-notifier.server';

describe('buildShareNotificationEmail & ShareNotifier', () => {
  it('produces generic Indonesian copy without interview title or inviter placeholder leaks', () => {
    const newInvite = buildShareNotificationEmail({
      toEmail: 'peserta@klinik.id',
      kind: 'clerk_invitation',
      actionUrl: 'https://openquestion.my.id/sign-up?__clerk_ticket=abc',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:1:round:1',
    });

    expect(newInvite.subject).toBe('Undangan Wawancara Privat - open-question');
    expect(newInvite.html).toContain('Buat Akun &amp; Buka Wawancara');
    expect(newInvite.html).toContain('tanpa perlu membuat workspace');
    expect(newInvite.html).not.toContain('{{inviter');
    expect(newInvite.text).toContain('https://openquestion.my.id/shared');

    const existingNotice = buildShareNotificationEmail({
      toEmail: 'lama@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/pasien-rawat-jalan',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:2:round:1',
    });

    expect(existingNotice.subject).toBe('Akses Wawancara Privat Baru - open-question');
    expect(existingNotice.html).toContain('Buka Wawancara');
  });

  it('uses NoopNotifier when SHARE_EMAIL_MODE is noop or API key is missing', async () => {
    mockEnvMode = 'noop';
    mockApiKey = undefined;
    const notifier = createShareNotifierFromEnv();
    const result = await notifier.send({
      toEmail: 'test@example.com',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:1:round:1',
    });
    expect(result).toEqual({ ok: true, providerMsgId: 'noop:share:1:round:1' });
  });
});
