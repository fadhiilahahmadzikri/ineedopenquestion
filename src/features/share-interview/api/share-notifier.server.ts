import 'server-only';
import { Resend } from 'resend';
import { SHARE_LIMITS, type EmailOutboxKind } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';

export interface ShareNotificationPayload {
  toEmail: string;
  kind: EmailOutboxKind;
  actionUrl: string;
  sharedHubUrl: string;
  expiresInDays: number;
  idempotencyKey: string;
}

export type ShareNotificationResult =
  | { ok: true; providerMsgId: string }
  | { ok: false; errorCode: string; retryable: boolean };

export interface ShareNotifier {
  send(payload: ShareNotificationPayload): Promise<ShareNotificationResult>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Generates neutral Indonesian share email copy with zero interview title or owner identity leak.
 */
export function buildShareNotificationEmail(payload: ShareNotificationPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const isNewAccountInvite = payload.kind === 'clerk_invitation';
  const subject = isNewAccountInvite
    ? 'Undangan Wawancara Privat - open-question'
    : 'Akses Wawancara Privat Baru - open-question';

  const ctaLabel = isNewAccountInvite ? 'Buat Akun & Buka Wawancara' : 'Buka Wawancara';
  const safeCtaLabel = escapeHtml(ctaLabel);
  const safeActionUrl = escapeHtml(payload.actionUrl);
  const safeHubUrl = escapeHtml(payload.sharedHubUrl);

  const introText = isNewAccountInvite
    ? 'Anda diundang untuk mengikuti sesi wawancara suara privat di open-question. Masuk atau daftar menggunakan alamat email ini (bisa langsung dengan Google) untuk membuka tautan wawancara, tanpa perlu membuat workspace.'
    : 'Akun email Anda baru saja diberi akses ke sesi wawancara suara privat di open-question. Masuk dengan alamat email ini untuk memulai wawancara.';

  const expiryText = `Akses undangan berlaku selama ${payload.expiresInDays} hari sejak dikirim, kecuali dicabut lebih awal oleh penyelenggara.`;

  const html = [
    '<!doctype html>',
    '<html lang="id">',
    '<body style="margin:0;padding:24px;background:#0b0e14;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;">',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#131722;border:1px solid #232836;border-radius:14px;padding:28px;">',
    '<tr><td>',
    '<p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#93c5fd;">open-question</p>',
    '<h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#ffffff;">Undangan Wawancara Privat</h1>',
    `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#d4d4d8;">${introText}</p>`,
    '<p style="margin:22px 0;">',
    `<a href="${safeActionUrl}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:#ffffff;color:#09090b;font-size:14px;font-weight:600;text-decoration:none;">${safeCtaLabel}</a>`,
    '</p>',
    `<p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#a1a1aa;">Jika Anda sudah masuk ke akun open-question, Anda juga dapat melihat daftar wawancara yang dibagikan di <a href="${safeHubUrl}" style="color:#93c5fd;text-decoration:underline;">Halaman Dibagikan</a>.</p>`,
    `<p style="margin:14px 0 0;font-size:12px;line-height:1.5;color:#71717a;">${expiryText}</p>`,
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('');

  const text = [
    'open-question - Undangan Wawancara Privat',
    '',
    introText,
    '',
    `${ctaLabel}: ${payload.actionUrl}`,
    `Daftar wawancara dibagikan: ${payload.sharedHubUrl}`,
    '',
    expiryText,
  ].join('\n');

  return { subject, html, text };
}

class NoopShareNotifier implements ShareNotifier {
  async send(payload: ShareNotificationPayload): Promise<ShareNotificationResult> {
    return {
      ok: true,
      providerMsgId: `noop:${payload.idempotencyKey}`,
    };
  }
}

class ResendShareNotifier implements ShareNotifier {
  private readonly client: Resend;
  private readonly fromAddress: string;

  constructor(apiKey: string, fromAddress: string) {
    this.client = new Resend(apiKey);
    this.fromAddress = fromAddress;
  }

  async send(payload: ShareNotificationPayload): Promise<ShareNotificationResult> {
    const emailContent = buildShareNotificationEmail(payload);
    try {
      const { data, error } = await this.client.emails.send(
        {
          from: this.fromAddress,
          to: [payload.toEmail],
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        },
        { idempotencyKey: payload.idempotencyKey },
      );

      if (error) {
        const statusCode =
          typeof (error as { statusCode?: unknown }).statusCode === 'number'
            ? (error as { statusCode: number }).statusCode
            : null;
        const name = error.name || 'resend_error';
        const retryable = statusCode === null || statusCode === 429 || statusCode >= 500;
        return {
          ok: false,
          errorCode: statusCode ? `resend_${statusCode}_${name}` : `resend_${name}`,
          retryable,
        };
      }

      return {
        ok: true,
        providerMsgId: data?.id ?? `resend:${payload.idempotencyKey}`,
      };
    } catch (err) {
      const code = err instanceof Error ? err.name : 'network_error';
      return {
        ok: false,
        errorCode: `resend_exception_${code}`,
        retryable: true,
      };
    }
  }
}

export function createShareNotifierFromEnv(overrideMode?: 'provider' | 'noop'): ShareNotifier {
  const env = getServerEnv();
  const mode = overrideMode ?? env.SHARE_EMAIL_MODE;
  if (mode === 'noop' || !env.EMAIL_PROVIDER_API_KEY) {
    return new NoopShareNotifier();
  }
  return new ResendShareNotifier(env.EMAIL_PROVIDER_API_KEY, env.EMAIL_FROM);
}

export function getShareExpiresDays(): number {
  return SHARE_LIMITS.INVITE_EXPIRES_DAYS;
}
