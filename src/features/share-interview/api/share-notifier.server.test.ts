import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

let mockEnvMode: 'provider' | 'noop' = 'noop';
let mockApiKey: string | undefined;

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    APP_ORIGIN: 'https://openquestion.my.id',
    SHARE_EMAIL_MODE: mockEnvMode,
    EMAIL_PROVIDER_API_KEY: mockApiKey,
    EMAIL_FROM: 'open-question <noreply@openquestion.my.id>',
  }),
}));

import { buildShareNotificationEmail, createShareNotifierFromEnv } from './share-notifier.server';

describe('buildShareNotificationEmail & ShareNotifier', () => {
  it('renders React Email Dither-structured dark obsidian template without interview title or placeholder leaks', async () => {
    const newInvite = await buildShareNotificationEmail({
      toEmail: 'peserta@klinik.id',
      kind: 'clerk_invitation',
      actionUrl: 'https://openquestion.my.id/sign-up?__clerk_ticket=abc',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:1:round:1',
      appOrigin: 'https://openquestion.my.id',
      organizerName: 'Klinik Sentosa',
    });

    expect(newInvite.subject).toBe('Undangan Wawancara Privat - open-question');
    expect(newInvite.html).toContain('lang="id"');
    expect(newInvite.html).toContain('#060911');
    expect(newInvite.html).toContain('#12151f');
    expect(newInvite.html).toContain('https://openquestion.my.id/images/brand-icon.png');
    expect(newInvite.html).toContain('https://openquestion.my.id/og-image.png');
    expect(newInvite.html).toContain('Penyelenggara: Klinik Sentosa');
    expect(newInvite.html).toContain('Buat Akun &amp; Buka Wawancara');
    expect(newInvite.html).toContain('tanpa perlu membuat workspace');
    expect(newInvite.html).not.toContain('{{inviter');
    expect(newInvite.html).not.toContain('example.com');
    expect(newInvite.html).not.toContain('123 Market Street');
    expect(newInvite.html).not.toContain('Unsubscribe');
    expect(newInvite.text).toContain('https://openquestion.my.id/shared');
    expect(newInvite.text).toContain('Klinik Sentosa');

    const existingNotice = await buildShareNotificationEmail({
      toEmail: 'lama@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/pasien-rawat-jalan',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:2:round:1',
    });

    expect(existingNotice.subject).toBe('Akses Wawancara Privat Baru - open-question');
    expect(existingNotice.html).toContain('AKSES WAWANCARA BARU');
    expect(existingNotice.html).toContain('Buka Wawancara');
  });

  it('conditionally renders PNG social icons only when active database links exist and omits when empty', async () => {
    const withoutSocials = await buildShareNotificationEmail({
      toEmail: 'kosong@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:no-social',
      appOrigin: 'https://openquestion.my.id',
      socialLinks: [],
    });

    expect(withoutSocials.html).not.toContain('/images/email/social/');

    const withSocials = await buildShareNotificationEmail({
      toEmail: 'sosmed@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:with-social',
      appOrigin: 'https://openquestion.my.id',
      socialLinks: [
        {
          title: 'Instagram Klinik',
          url: 'https://instagram.com/kliniksentosa',
          platformKey: 'instagram',
        },
        {
          title: 'Portal Resmi',
          url: 'https://kliniksentosa.id',
          platformKey: 'website',
        },
        {
          title: 'Tautan Tidak Aman',
          url: 'javascript:alert(1)',
          platformKey: 'x',
        },
      ],
    });

    expect(withSocials.html).toContain('https://openquestion.my.id/images/email/social/instagram.png');
    expect(withSocials.html).toContain('https://instagram.com/kliniksentosa');
    expect(withSocials.html).toContain('https://openquestion.my.id/images/email/social/website.png');
    expect(withSocials.html).toContain('https://kliniksentosa.id');
    expect(withSocials.html).not.toContain('/images/email/social/x.png');
    expect(withSocials.html).not.toContain('javascript:alert(1)');
    expect(withSocials.html).not.toContain('/images/email/social/tiktok.png');
  });

  it('uses NoopNotifier when SHARE_EMAIL_MODE is noop or API key is missing', async () => {
    mockEnvMode = 'noop';
    mockApiKey = undefined;
    const notifier = createShareNotifierFromEnv();
    const result = await notifier.send({
      toEmail: 'test@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:1:round:1',
    });
    expect(result).toEqual({ ok: true, providerMsgId: 'noop:share:1:round:1' });
  });
});
