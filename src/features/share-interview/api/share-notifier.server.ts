import 'server-only';
import { createElement } from 'react';
import { render, toPlainText } from '@react-email/render';
import { Resend } from 'resend';
import {
  APP_PUBLIC_INFO,
  SHARE_LIMITS,
  type EmailOutboxKind,
} from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import type { ShareNotificationSocialLink } from '../model/contracts';
import {
  buildShareInvitationCopy,
  ShareInvitationEmail,
} from '../ui/ShareInvitationEmail';

export interface ShareNotificationPayload {
  toEmail: string;
  kind: EmailOutboxKind;
  actionUrl: string;
  sharedHubUrl: string;
  expiresInDays: number;
  idempotencyKey: string;
  appOrigin?: string;
  organizerName?: string;
  socialLinks?: readonly ShareNotificationSocialLink[];
}

export type ShareNotificationResult =
  | { ok: true; providerMsgId: string }
  | { ok: false; errorCode: string; retryable: boolean };

export interface ShareNotifier {
  send(payload: ShareNotificationPayload): Promise<ShareNotificationResult>;
}

/**
 * Renders the React Email invitation template with neutral interview-title privacy,
 * organizer workspace branding, and conditional workspace social links.
 */
export async function buildShareNotificationEmail(payload: ShareNotificationPayload): Promise<{
  subject: string;
  html: string;
  text: string;
}> {
  const { subject } = buildShareInvitationCopy({
    kind: payload.kind,
    expiresInDays: payload.expiresInDays,
    organizerName: payload.organizerName,
  });

  const html = await render(
    createElement(ShareInvitationEmail, {
      kind: payload.kind,
      actionUrl: payload.actionUrl,
      sharedHubUrl: payload.sharedHubUrl,
      expiresInDays: payload.expiresInDays,
      appOrigin: payload.appOrigin ?? APP_PUBLIC_INFO.CANONICAL_ORIGIN,
      organizerName: payload.organizerName,
      socialLinks: payload.socialLinks,
    }),
  );

  const text = toPlainText(html);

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
  private readonly defaultAppOrigin: string;

  constructor(apiKey: string, fromAddress: string, defaultAppOrigin: string) {
    this.client = new Resend(apiKey);
    this.fromAddress = fromAddress;
    this.defaultAppOrigin = defaultAppOrigin;
  }

  async send(payload: ShareNotificationPayload): Promise<ShareNotificationResult> {
    const emailContent = await buildShareNotificationEmail({
      ...payload,
      appOrigin: payload.appOrigin ?? this.defaultAppOrigin,
    });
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
  return new ResendShareNotifier(env.EMAIL_PROVIDER_API_KEY, env.EMAIL_FROM, env.APP_ORIGIN);
}

export function getShareExpiresDays(): number {
  return SHARE_LIMITS.INVITE_EXPIRES_DAYS;
}
