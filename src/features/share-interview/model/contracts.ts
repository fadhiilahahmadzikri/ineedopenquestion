import { z } from 'zod';
import type { SocialPlatformKey } from '@/entities/social-link';
import {
  INTERVIEW_VISIBILITIES,
  SHARE_LIMITS,
  type EmailOutboxStatus,
  type InterviewShareStatus,
  type InterviewVisibility,
} from '@/shared/config';
import { formatOutboxStatusLabel, formatShareStatusLabel } from '@/shared/i18n';

const singleEmailSchema = z
  .string()
  .trim()
  .min(3)
  .max(SHARE_LIMITS.MAX_EMAIL_LENGTH)
  .email()
  .transform((value) => value.toLowerCase());

export const updateVisibilitySchema = z.strictObject({
  visibility: z.enum(INTERVIEW_VISIBILITIES),
});

export const inviteSharesBodySchema = z.strictObject({
  emails: z
    .array(singleEmailSchema)
    .min(1, 'Masukkan minimal satu alamat email.')
    .max(
      SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL,
      `Maksimal ${SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL} email dalam sekali undang.`,
    ),
});

export const revokeSharesBodySchema = z.strictObject({
  shareIds: z.array(z.uuid()).min(1).max(SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW),
});

export interface EmailChipItem {
  email: string;
  valid: boolean;
}

export interface ParsedEmailBatch {
  validEmails: string[];
  invalidEmails: string[];
  exceededBatchLimit: boolean;
}

export function tokenizeEmailText(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);
}

export function parseEmailToken(raw: string): EmailChipItem {
  const normalized = raw.trim().toLowerCase();
  const parsed = singleEmailSchema.safeParse(normalized);
  return parsed.success
    ? { email: parsed.data, valid: true }
    : { email: normalized, valid: false };
}

export function appendEmailTokensToChips(
  existing: readonly EmailChipItem[],
  tokens: readonly string[],
): { chips: EmailChipItem[]; exceededBatchLimit: boolean } {
  const seen = new Set(existing.map((c) => c.email));
  const chips = [...existing];
  let exceededBatchLimit = false;

  for (const rawToken of tokens) {
    const item = parseEmailToken(rawToken);
    if (!item.email || seen.has(item.email)) continue;

    const validCount = chips.filter((c) => c.valid).length;
    if (item.valid && validCount >= SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL) {
      exceededBatchLimit = true;
      continue;
    }

    seen.add(item.email);
    chips.push(item);
  }

  return { chips, exceededBatchLimit };
}

/**
 * Splits multi-line / comma / whitespace email input into normalized unique emails and invalids.
 */
export function parseEmailBatchInput(raw: string): ParsedEmailBatch {
  const uniqueTokens = [...new Set(tokenizeEmailText(raw))];
  const validEmails: string[] = [];
  const invalidEmails: string[] = [];

  for (const token of uniqueTokens) {
    const parsed = parseEmailToken(token);
    if (parsed.valid) {
      validEmails.push(parsed.email);
    } else {
      invalidEmails.push(parsed.email);
    }
  }

  return {
    validEmails: validEmails.slice(0, SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL),
    invalidEmails,
    exceededBatchLimit: validEmails.length > SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL,
  };
}

export interface InterviewShareListItem {
  id: string;
  email: string;
  status: InterviewShareStatus;
  invitedAt: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  lastNotifiedAt: string | null;
  expiresAt: string | null;
  outboxStatus: EmailOutboxStatus | null;
  outboxErrorCode: string | null;
  resendAvailableAt: string | null;
}

export interface ShareNotificationSocialLink {
  title: string;
  url: string;
  platformKey: SocialPlatformKey;
}

export interface InterviewSharingOverview {
  interviewId: string;
  slug: string;
  visibility: InterviewVisibility;
  activeShareCount: number;
  maxActiveShares: number;
  dailyResendRemaining: number;
  items: InterviewShareListItem[];
}

export interface SharedWithMeItem {
  interviewId: string;
  slug: string;
  title: string;
  organizerName: string;
  expiresAt: string | null;
  invitedAt: string | null;
}

export interface SentInvitationListItem {
  shareId: string;
  tenantId: string;
  tenantName: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  interviewVisibility: InterviewVisibility;
  interviewStatus: 'draft' | 'published' | 'archived';
  email: string;
  status: InterviewShareStatus;
  invitedAt: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  lastNotifiedAt: string | null;
  expiresAt: string | null;
  outboxStatus: EmailOutboxStatus | null;
  outboxErrorCode: string | null;
  resendAvailableAt: string | null;
}

export interface ShareNotificationSocialLink {
  title: string;
  url: string;
  platformKey: SocialPlatformKey;
}

export interface SentInvitationsOverview {
  dailyResendRemaining: number;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: SentInvitationListItem[];
}

export function resolveShareDisplayStatus(item: {
  status: InterviewShareStatus;
  outboxStatus: EmailOutboxStatus | null;
}): {
  label: string;
  variant: 'squircleDestructive' | 'squircleEmerald' | 'squircleNeutral' | 'squircleSky';
} {
  if (item.status === 'revoked') {
    return { label: formatShareStatusLabel('revoked'), variant: 'squircleNeutral' };
  }
  if (item.outboxStatus === 'failed') {
    return { label: formatOutboxStatusLabel('failed'), variant: 'squircleDestructive' };
  }
  if (item.status === 'accepted') {
    return { label: formatShareStatusLabel('accepted'), variant: 'squircleEmerald' };
  }
  if (
    item.outboxStatus === 'sent' ||
    item.outboxStatus === 'pending' ||
    item.outboxStatus === 'sending'
  ) {
    return { label: formatOutboxStatusLabel(item.outboxStatus), variant: 'squircleNeutral' };
  }
  return { label: formatShareStatusLabel(item.status), variant: 'squircleSky' };
}

export function getResendCooldownLabel(resendAvailableAt: string | null): {
  onCooldown: boolean;
  label: string;
} {
  if (!resendAvailableAt) return { onCooldown: false, label: 'Kirim ulang email' };
  const diffMs = new Date(resendAvailableAt).getTime() - Date.now();
  if (diffMs <= 0) return { onCooldown: false, label: 'Kirim ulang email' };
  const minutesLeft = Math.max(1, Math.ceil(diffMs / 60_000));
  return { onCooldown: true, label: `Kirim ulang (tunggu ${minutesLeft} mnt)` };
}

export function getSentInvitationResendState(input: {
  status: InterviewShareStatus;
  interviewStatus: 'draft' | 'published' | 'archived';
  interviewVisibility: InterviewVisibility;
  resendAvailableAt: string | null;
  dailyResendRemaining: number;
  isResending: boolean;
}): {
  canResend: boolean;
  label: string;
} {
  if (input.status === 'revoked') {
    return { canResend: false, label: 'Akses dicabut' };
  }
  if (input.interviewStatus !== 'published') {
    return { canResend: false, label: 'Kirim ulang (wawancara belum Terbit)' };
  }
  if (input.interviewVisibility !== 'private') {
    return { canResend: false, label: 'Kirim ulang (khusus mode Privat)' };
  }
  if (input.dailyResendRemaining <= 0) {
    return { canResend: false, label: 'Kirim ulang (kuota harian penuh)' };
  }
  const cooldown = getResendCooldownLabel(input.resendAvailableAt);
  if (cooldown.onCooldown) {
    return { canResend: false, label: cooldown.label };
  }
  return {
    canResend: !input.isResending,
    label: cooldown.label,
  };
}
