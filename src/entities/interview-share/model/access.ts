import type { InterviewShareStatus, InterviewVisibility, SessionStatus } from '@/shared/config';
import { normalizeEmailAddress } from '@/shared/auth';

export interface ShareAccessCandidate {
  id: string;
  email: string;
  status: InterviewShareStatus;
  expiresAt: Date | null;
}

export type PrivateShareMatch =
  | { allowed: true; share: ShareAccessCandidate }
  | { allowed: false; reason: 'no_verified_email' | 'not_invited' | 'revoked' | 'expired' };

export type SessionShareGuardDecision =
  | { action: 'allow' }
  | { action: 'deny_unauthenticated'; shouldBlockSession: false; reason: string }
  | { action: 'deny_forbidden'; shouldBlockSession: boolean; reason: string };

/**
 * Matches verified Clerk emails against interview_shares rows, rejecting revoked and expired rows.
 */
export function evaluatePrivateShareAccess(
  verifiedEmails: readonly string[],
  shares: readonly ShareAccessCandidate[],
  now: Date = new Date(),
): PrivateShareMatch {
  const verifiedSet = new Set(
    verifiedEmails.map(normalizeEmailAddress).filter((email) => email.length > 0),
  );
  if (verifiedSet.size === 0) {
    return { allowed: false, reason: 'no_verified_email' };
  }

  const matching = shares.filter((share) =>
    verifiedSet.has(normalizeEmailAddress(share.email)),
  );
  if (matching.length === 0) {
    return { allowed: false, reason: 'not_invited' };
  }

  const nowMs = now.getTime();
  const active = matching.find(
    (share) =>
      share.status !== 'revoked' &&
      (share.expiresAt === null || share.expiresAt.getTime() > nowMs),
  );
  if (active) {
    return { allowed: true, share: active };
  }

  if (matching.some((share) => share.status === 'revoked')) {
    return { allowed: false, reason: 'revoked' };
  }

  return { allowed: false, reason: 'expired' };
}

/**
 * Evaluates live share revocation/expiration and Clerk binding for an existing interview session.
 * Private sessions require a live matching Clerk session and an active share on every request.
 */
export function evaluateSessionShareGuard(input: {
  sessionStatus: SessionStatus;
  interviewVisibility: InterviewVisibility;
  respondentClerkUserId: string | null;
  interviewShareId: string | null;
  viewerClerkUserId: string | null;
  viewerVerifiedEmails: readonly string[];
  share: ShareAccessCandidate | null;
  now?: Date;
}): SessionShareGuardDecision {
  if (input.sessionStatus === 'blocked') {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: false,
      reason: 'session_blocked',
    };
  }

  if (input.interviewVisibility === 'public') {
    return { action: 'allow' };
  }

  if (!input.respondentClerkUserId || !input.interviewShareId) {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'missing_session_binding',
    };
  }

  if (!input.viewerClerkUserId) {
    return {
      action: 'deny_unauthenticated',
      shouldBlockSession: false,
      reason: 'unauthenticated',
    };
  }

  if (input.viewerClerkUserId !== input.respondentClerkUserId) {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: false,
      reason: 'clerk_user_mismatch',
    };
  }

  if (!input.share) {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'share_missing',
    };
  }

  const now = input.now ?? new Date();
  if (input.share.status === 'revoked') {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'share_revoked',
    };
  }

  if (input.share.expiresAt && input.share.expiresAt.getTime() <= now.getTime()) {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'share_expired',
    };
  }

  const verifiedSet = new Set(
    input.viewerVerifiedEmails.map(normalizeEmailAddress).filter((email) => email.length > 0),
  );
  if (!verifiedSet.has(normalizeEmailAddress(input.share.email))) {
    return {
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'email_not_verified_or_mismatch',
    };
  }

  return { action: 'allow' };
}
