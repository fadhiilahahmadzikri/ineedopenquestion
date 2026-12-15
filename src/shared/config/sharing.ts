export const SESSION_STATUSES = ['in_progress', 'completed', 'abandoned', 'blocked'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_QUESTION_STAGES = ['question', 'review', 'completed'] as const;
export type SessionQuestionStage = (typeof SESSION_QUESTION_STAGES)[number];

export interface SessionQuestionPosition {
  currentQuestionStage: SessionQuestionStage;
  currentQuestionNumber: number | null;
  currentQuestionId: string | null;
  currentQuestionPrompt: string | null;
}

export const COMPLETED_SESSION_POSITION: SessionQuestionPosition = {
  currentQuestionStage: 'completed',
  currentQuestionNumber: null,
  currentQuestionId: null,
  currentQuestionPrompt: null,
};

export const INTERVIEW_VISIBILITIES = ['public', 'private'] as const;
export type InterviewVisibility = (typeof INTERVIEW_VISIBILITIES)[number];

export const INTERVIEW_SHARE_STATUSES = ['invited', 'accepted', 'revoked'] as const;
export type InterviewShareStatus = (typeof INTERVIEW_SHARE_STATUSES)[number];

export const EMAIL_OUTBOX_KINDS = ['clerk_invitation', 'share_notice'] as const;
export type EmailOutboxKind = (typeof EMAIL_OUTBOX_KINDS)[number];

export const EMAIL_OUTBOX_STATUSES = ['pending', 'sending', 'sent', 'failed', 'skipped'] as const;
export type EmailOutboxStatus = (typeof EMAIL_OUTBOX_STATUSES)[number];

export const INTERVIEW_SHARE_AUDIT_ACTIONS = [
  'visibility_changed',
  'invited',
  'accepted',
  'revoked',
  'resent',
  'session_blocked',
] as const;
export type InterviewShareAuditAction = (typeof INTERVIEW_SHARE_AUDIT_ACTIONS)[number];

export const SHARE_LIMITS = {
  MAX_RECIPIENTS_PER_CALL: 20,
  MAX_ACTIVE_SHARES_PER_INTERVIEW: 50,
  MAX_NEW_INVITES_PER_OWNER_PER_DAY: 100,
  MAX_RESEND_DAILY_QUOTA: 90,
  INVITE_EXPIRES_DAYS: 14,
  RESEND_COOLDOWN_MS: 60 * 60 * 1000,
  MAX_EMAIL_LENGTH: 254,
  OUTBOX_MAX_ATTEMPTS: 5,
  OUTBOX_BATCH_SIZE: 10,
  PROVIDER_THROTTLE_MS: 220,
} as const;

export const OUTBOX_BACKOFF_MINUTES = [1, 5, 30, 120, 720] as const;
