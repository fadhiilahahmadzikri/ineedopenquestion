import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { render, toPlainText } from '@react-email/render';
import { Resend, type Attachment } from 'resend';
import type { SocialPlatformKey } from '@/entities/social-link';
import {
  APP_PUBLIC_INFO,
  EMAIL_SOCIAL_PNG_LOGOS,
  EMAIL_THEME_TOKENS,
  SHARE_LIMITS,
  type EmailOutboxKind,
} from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import type { ShareNotificationSocialLink } from '../model/contracts';
import {
  buildShareInvitationCopy,
  ShareInvitationEmail,
  type ShareInvitationEmailImageSrcs,
} from '../ui/ShareInvitationEmail';

export interface ShareNotificationPayload {
  toEmail: string;
  kind: EmailOutboxKind;
  actionUrl: string;
  sharedHubUrl: string;
  expiresInDays: number;
  idempotencyKey: string;
  appOrigin?: string;
  interviewTitle?: string;
  organizerName?: string;
  socialLinks?: readonly ShareNotificationSocialLink[];
  inlineImages?: boolean;
}

export type ShareNotificationResult =
  | { ok: true; providerMsgId: string }
  | { ok: false; errorCode: string; retryable: boolean };

export interface ShareNotifier {
  send(payload: ShareNotificationPayload): Promise<ShareNotificationResult>;
}

const publicAssetBufferCache = new Map<string, Buffer | null>();

function readPublicAssetCached(publicRelativePath: string): Buffer | null {
  const normalized = publicRelativePath.replace(/^\//, '');
  if (publicAssetBufferCache.has(normalized)) {
    return publicAssetBufferCache.get(normalized) ?? null;
  }
  const absPath = path.resolve(process.cwd(), 'public', normalized);
  try {
    const data = fs.readFileSync(absPath);
    publicAssetBufferCache.set(normalized, data);
    return data;
  } catch {
    publicAssetBufferCache.set(normalized, null);
    return null;
  }
}

function buildInlineMedia(socialLinks: readonly ShareNotificationSocialLink[] | undefined): {
  imageSrcs: ShareInvitationEmailImageSrcs;
  attachments: Attachment[];
} {
  const imageSrcs: ShareInvitationEmailImageSrcs = {};
  const attachments: Attachment[] = [];

  const brandBuf = readPublicAssetCached(APP_PUBLIC_INFO.BRAND_ICON_PATH);
  if (brandBuf) {
    const contentId = 'oq-brand-icon';
    imageSrcs.brandIconSrc = `cid:${contentId}`;
    attachments.push({
      content: brandBuf,
      filename: 'brand-icon.png',
      contentType: 'image/png',
      contentId,
    });
  }

  const heroBuf = readPublicAssetCached(EMAIL_THEME_TOKENS.HERO_IMAGE_PATH);
  if (heroBuf) {
    const contentId = 'oq-hero-banner';
    imageSrcs.heroImageSrc = `cid:${contentId}`;
    attachments.push({
      content: heroBuf,
      filename: 'hero.jpg',
      contentType: 'image/jpeg',
      contentId,
    });
  }

  if (socialLinks && socialLinks.length > 0) {
    const socialSrcByKey: Partial<Record<SocialPlatformKey, string>> = {};
    const seenKeys = new Set<SocialPlatformKey>();
    for (const item of socialLinks) {
      if (seenKeys.has(item.platformKey)) continue;
      let isSafeHttp = false;
      try {
        const parsed = new URL(item.url.trim());
        isSafeHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        isSafeHttp = false;
      }
      if (!isSafeHttp) continue;
      seenKeys.add(item.platformKey);

      const relPath =
        EMAIL_SOCIAL_PNG_LOGOS[item.platformKey] ?? EMAIL_SOCIAL_PNG_LOGOS.website;
      const socialBuf = readPublicAssetCached(relPath);
      if (!socialBuf) continue;

      const contentId = `oq-social-${item.platformKey}`;
      socialSrcByKey[item.platformKey] = `cid:${contentId}`;
      attachments.push({
        content: socialBuf,
        filename: `${item.platformKey}.png`,
        contentType: 'image/png',
        contentId,
      });
    }
    if (Object.keys(socialSrcByKey).length > 0) {
      imageSrcs.socialSrcByKey = socialSrcByKey;
    }
  }

  return { imageSrcs, attachments };
}

/**
 * Renders the React Email invitation template with interview-title header,
 * inline CID attachments (so Gmail renders images immediately), and conditional DB socials.
 */
export async function buildShareNotificationEmail(payload: ShareNotificationPayload): Promise<{
  subject: string;
  html: string;
  text: string;
  attachments: Attachment[];
}> {
  const { subject } = buildShareInvitationCopy({
    kind: payload.kind,
    expiresInDays: payload.expiresInDays,
    interviewTitle: payload.interviewTitle,
    organizerName: payload.organizerName,
  });

  const useInlineCid = payload.inlineImages !== false;
  const media = useInlineCid
    ? buildInlineMedia(payload.socialLinks)
    : { imageSrcs: undefined, attachments: [] };

  const html = await render(
    createElement(ShareInvitationEmail, {
      kind: payload.kind,
      actionUrl: payload.actionUrl,
      sharedHubUrl: payload.sharedHubUrl,
      expiresInDays: payload.expiresInDays,
      appOrigin: payload.appOrigin ?? APP_PUBLIC_INFO.CANONICAL_ORIGIN,
      interviewTitle: payload.interviewTitle,
      organizerName: payload.organizerName,
      socialLinks: payload.socialLinks,
      imageSrcs: media.imageSrcs,
    }),
  );

  const text = toPlainText(html);

  return { subject, html, text, attachments: media.attachments };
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
      inlineImages: payload.inlineImages ?? true,
    });
    try {
      const { data, error } = await this.client.emails.send(
        {
          from: this.fromAddress,
          to: [payload.toEmail],
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
          ...(emailContent.attachments.length > 0
            ? { attachments: emailContent.attachments }
            : {}),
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
