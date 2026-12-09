import { z } from 'zod';
import {
  INTERVIEW_VISIBILITIES,
  SHARE_LIMITS,
  type EmailOutboxStatus,
  type InterviewShareStatus,
  type InterviewVisibility,
} from '@/shared/config';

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

export interface ParsedEmailBatch {
  validEmails: string[];
  invalidEmails: string[];
  exceededBatchLimit: boolean;
}

/**
 * Splits multi-line / comma / whitespace email input into normalized unique emails and invalids.
 */
export function parseEmailBatchInput(raw: string): ParsedEmailBatch {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);

  const uniqueTokens = [...new Set(tokens)];
  const validEmails: string[] = [];
  const invalidEmails: string[] = [];

  for (const token of uniqueTokens) {
    const parsed = singleEmailSchema.safeParse(token);
    if (parsed.success) {
      validEmails.push(parsed.data);
    } else {
      invalidEmails.push(token);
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

export interface InterviewSharingOverview {
  interviewId: string;
  slug: string;
  visibility: InterviewVisibility;
  activeShareCount: number;
  maxActiveShares: number;
  dailyResendRemaining: number;
  items: InterviewShareListItem[];
}
