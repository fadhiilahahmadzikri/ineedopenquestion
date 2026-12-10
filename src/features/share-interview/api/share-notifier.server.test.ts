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
  it('places interviewTitle in subject and H1 header with essential-only copy and inline CID images', async () => {
    const newInvite = await buildShareNotificationEmail({
      toEmail: 'peserta@klinik.id',
      kind: 'clerk_invitation',
      actionUrl: 'https://openquestion.my.id/sign-up?__clerk_ticket=abc',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:1:round:1',
      appOrigin: 'https://openquestion.my.id',
      interviewTitle: 'Just Asking About Healthcare Experiences',
      organizerName: 'Klinik Sentosa',
    });

    expect(newInvite.subject).toBe('Just Asking About Healthcare Experiences - open-question');
    expect(newInvite.html).toContain('lang="id"');
    expect(newInvite.html).toContain('#060911');
    expect(newInvite.html).toContain('#12151f');
    expect(newInvite.html).toContain('#2563eb');
    expect(newInvite.html).toContain('Just Asking About Healthcare Experiences');
    expect(newInvite.html).toContain('Klinik Sentosa mengundang Anda');
    expect(newInvite.html).toContain('Buat Akun &amp; Buka Wawancara');
    expect(newInvite.html).toContain('tanpa perlu membuat workspace');
    expect(newInvite.html).toContain('src="cid:oq-brand-icon"');
    expect(newInvite.html).toContain('src="cid:oq-hero-banner"');
    expect(newInvite.attachments.map((item) => item.contentId)).toEqual([
      'oq-brand-icon',
      'oq-hero-banner',
    ]);
    expect(newInvite.html).not.toContain('{{inviter');
    expect(newInvite.html).not.toContain('example.com');
    expect(newInvite.html).not.toContain('123 Market Street');
    expect(newInvite.html).not.toContain('Unsubscribe');
    expect(newInvite.text).toContain('Just Asking About Healthcare Experiences');
    expect(newInvite.text).toContain('https://openquestion.my.id/shared');

    const webPreview = await buildShareNotificationEmail({
      toEmail: 'lama@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/pasien-rawat-jalan',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:2:round:1',
      interviewTitle: 'Survei Rawat Jalan',
      inlineImages: false,
    });

    expect(webPreview.subject).toBe('Survei Rawat Jalan - open-question');
    expect(webPreview.html).toContain('https://openquestion.my.id/images/brand-icon.png');
    expect(webPreview.html).toContain('https://openquestion.my.id/images/email/hero.jpg');
    expect(webPreview.attachments).toEqual([]);
    expect(webPreview.html).toContain('Buka Wawancara');
  });

  it('conditionally embeds PNG social icons as CID attachments only when active DB links exist', async () => {
    const withoutSocials = await buildShareNotificationEmail({
      toEmail: 'kosong@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:no-social',
      appOrigin: 'https://openquestion.my.id',
      interviewTitle: 'Wawancara Demo',
      socialLinks: [],
    });

    expect(withoutSocials.html).not.toContain('cid:oq-social-');
    expect(withoutSocials.attachments.map((item) => item.contentId)).toEqual([
      'oq-brand-icon',
      'oq-hero-banner',
    ]);

    const withSocials = await buildShareNotificationEmail({
      toEmail: 'sosmed@klinik.id',
      kind: 'share_notice',
      actionUrl: 'https://openquestion.my.id/i/demo',
      sharedHubUrl: 'https://openquestion.my.id/shared',
      expiresInDays: 14,
      idempotencyKey: 'share:with-social',
      appOrigin: 'https://openquestion.my.id',
      interviewTitle: 'Wawancara Demo',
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

    expect(withSocials.html).toContain('src="cid:oq-social-instagram"');
    expect(withSocials.html).toContain('https://instagram.com/kliniksentosa');
    expect(withSocials.html).toContain('src="cid:oq-social-website"');
    expect(withSocials.html).toContain('https://kliniksentosa.id');
    expect(withSocials.html).not.toContain('cid:oq-social-x');
    expect(withSocials.html).not.toContain('javascript:alert(1)');
    expect(withSocials.attachments.map((item) => item.contentId)).toEqual([
      'oq-brand-icon',
      'oq-hero-banner',
      'oq-social-instagram',
      'oq-social-website',
    ]);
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
