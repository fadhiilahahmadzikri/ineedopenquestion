import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import {
  API_ROUTES,
  EMAIL_OUTBOX_STATUSES,
  INTERVIEW_SHARE_STATUSES,
  INTERVIEW_VISIBILITIES,
  type InterviewVisibility,
} from '@/shared/config';
import type { InterviewSharingOverview } from '../model/contracts';

const shareItemSchema = z.object({
  id: z.string(),
  email: z.string(),
  status: z.enum(INTERVIEW_SHARE_STATUSES),
  invitedAt: z.string().nullable(),
  acceptedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  lastNotifiedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  outboxStatus: z.enum(EMAIL_OUTBOX_STATUSES).nullable(),
  outboxErrorCode: z.string().nullable(),
  resendAvailableAt: z.string().nullable(),
});

const sharingOverviewSchema = z.object({
  interviewId: z.string(),
  slug: z.string(),
  visibility: z.enum(INTERVIEW_VISIBILITIES),
  activeShareCount: z.number(),
  maxActiveShares: z.number(),
  dailyResendRemaining: z.number(),
  items: z.array(shareItemSchema),
});

const updateVisibilityResponseSchema = z.object({
  interviewId: z.string(),
  visibility: z.enum(INTERVIEW_VISIBILITIES),
});

const inviteResponseSchema = z.object({
  invited: z.array(
    z.object({
      id: z.string(),
      email: z.string(),
      status: z.enum(['invited', 'accepted']),
    }),
  ),
});

const revokeResponseSchema = z.object({
  revokedCount: z.number(),
  blockedSessionCount: z.number(),
});

const resendResponseSchema = z.object({
  queued: z.literal(true),
  nextRetryAllowedAt: z.string(),
});

export async function getInterviewSharingClient(
  interviewId: string,
): Promise<InterviewSharingOverview> {
  return fetchJson(API_ROUTES.ADMIN_INTERVIEW_SHARES(interviewId), sharingOverviewSchema, {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function updateInterviewVisibilityClient(
  interviewId: string,
  visibility: InterviewVisibility,
) {
  return fetchJson(
    API_ROUTES.ADMIN_INTERVIEW_VISIBILITY(interviewId),
    updateVisibilityResponseSchema,
    {
      method: 'PATCH',
      body: JSON.stringify({ visibility }),
    },
  );
}

export async function inviteInterviewSharesClient(interviewId: string, emails: string[]) {
  return fetchJson(API_ROUTES.ADMIN_INTERVIEW_SHARES(interviewId), inviteResponseSchema, {
    method: 'POST',
    body: JSON.stringify({ emails }),
  });
}

export async function revokeInterviewShareClient(interviewId: string, shareId: string) {
  return fetchJson(
    API_ROUTES.ADMIN_INTERVIEW_SHARE_DETAIL(interviewId, shareId),
    revokeResponseSchema,
    { method: 'DELETE' },
  );
}

export async function bulkRevokeInterviewSharesClient(interviewId: string, shareIds: string[]) {
  return fetchJson(API_ROUTES.ADMIN_INTERVIEW_SHARES(interviewId), revokeResponseSchema, {
    method: 'DELETE',
    body: JSON.stringify({ shareIds }),
  });
}

export async function resendInterviewShareClient(interviewId: string, shareId: string) {
  return fetchJson(
    API_ROUTES.ADMIN_INTERVIEW_SHARE_RESEND(interviewId, shareId),
    resendResponseSchema,
    { method: 'POST' },
  );
}
