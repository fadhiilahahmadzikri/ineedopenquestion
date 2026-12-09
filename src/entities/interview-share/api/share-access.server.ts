import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import { interviewSchema, type InterviewDefinition } from '@/entities/interview/@x/interview-share';
import { invalidateLiveSessionCache } from '@/entities/session/@x/interview-share';
import type { InterviewShareStatus, InterviewVisibility, SessionStatus } from '@/shared/config';
import { normalizeEmailAddress } from '@/shared/auth';
import {
  getOptionalVerifiedClerkViewer,
  type VerifiedClerkViewer,
} from '@/shared/auth/server';
import { hashSessionSecret } from '@/shared/lib/crypto';
import {
  getDb,
  interviews,
  interviewSessions,
  interviewShareAuditLogs,
  interviewShares,
  workspaces,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { evaluatePrivateShareAccess, evaluateSessionShareGuard } from '../model/access';

export interface PublishedInterviewAccessRecord {
  interviewId: string;
  tenantId: string;
  slug: string;
  title: string;
  visibility: InterviewVisibility;
  definition: InterviewDefinition;
}

export type RespondentInterviewAccessResult =
  | {
      status: 'public';
      interview: PublishedInterviewAccessRecord;
    }
  | {
      status: 'private_allowed';
      interview: PublishedInterviewAccessRecord;
      viewer: VerifiedClerkViewer;
      share: {
        id: string;
        email: string;
        status: InterviewShareStatus;
        expiresAt: Date | null;
      };
    }
  | { status: 'auth_required' }
  | { status: 'denied' };

const NEUTRAL_PRIVATE_DENIED_MESSAGE = 'Wawancara tidak tersedia atau akses Anda telah dicabut.';

/**
 * Internal resolver selecting both public and private published interviews in active workspaces.
 * Never expose results directly without passing through `resolveRespondentInterviewAccess`.
 */
async function getPublishedInterviewForAccessCheck(
  slug: string,
): Promise<PublishedInterviewAccessRecord | null> {
  const db = getDb();
  const [row] = await db
    .select({
      interviewId: interviews.id,
      tenantId: interviews.tenantId,
      slug: interviews.slug,
      title: interviews.title,
      visibility: interviews.visibility,
      definition: interviews.definition,
    })
    .from(interviews)
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(
      and(
        eq(interviews.slug, slug),
        eq(interviews.status, 'published'),
        eq(workspaces.status, 'active'),
      ),
    )
    .limit(1);

  if (!row) return null;

  return {
    interviewId: row.interviewId,
    tenantId: row.tenantId,
    slug: row.slug,
    title: row.title,
    visibility: row.visibility,
    definition: interviewSchema.parse(row.definition),
  };
}

/**
 * Resolves respondent access with identical outcomes for nonexistent slugs and unauthorized private slugs:
 * - Unauthenticated -> `auth_required` (redirects to sign-in without existence leak)
 * - Authenticated without active verified-email share -> `denied` (neutral screen without metadata leak)
 */
export async function resolveRespondentInterviewAccess(
  slug: string,
  options?: { acceptInvite?: boolean },
): Promise<RespondentInterviewAccessResult> {
  const published = await getPublishedInterviewForAccessCheck(slug);
  if (published?.visibility === 'public') {
    return { status: 'public', interview: published };
  }

  const viewer = await getOptionalVerifiedClerkViewer();
  if (!viewer) {
    return { status: 'auth_required' };
  }

  if (!published || viewer.verifiedEmails.length === 0) {
    return { status: 'denied' };
  }

  const db = getDb();
  const shares = await db
    .select({
      id: interviewShares.id,
      email: interviewShares.email,
      status: interviewShares.status,
      expiresAt: interviewShares.expiresAt,
    })
    .from(interviewShares)
    .where(
      and(
        eq(interviewShares.interviewId, published.interviewId),
        inArray(interviewShares.email, viewer.verifiedEmails),
      ),
    );

  const match = evaluatePrivateShareAccess(viewer.verifiedEmails, shares);
  if (!match.allowed) {
    return { status: 'denied' };
  }

  let effectiveStatus: InterviewShareStatus = match.share.status;
  if (options?.acceptInvite && match.share.status === 'invited') {
    const now = new Date();
    const [transitioned] = await db
      .update(interviewShares)
      .set({
        status: 'accepted',
        acceptedByClerkUserId: viewer.clerkUserId,
        acceptedAt: now,
        updatedAt: now,
      })
      .where(and(eq(interviewShares.id, match.share.id), eq(interviewShares.status, 'invited')))
      .returning({ id: interviewShares.id });

    if (transitioned) {
      effectiveStatus = 'accepted';
      await db.insert(interviewShareAuditLogs).values({
        tenantId: published.tenantId,
        interviewId: published.interviewId,
        actorClerkUserId: viewer.clerkUserId,
        action: 'accepted',
        emailHmac: hashSessionSecret(normalizeEmailAddress(match.share.email)),
        metadata: { shareId: match.share.id },
      });
    }
  }

  return {
    status: 'private_allowed',
    interview: published,
    viewer,
    share: {
      id: match.share.id,
      email: match.share.email,
      status: effectiveStatus,
      expiresAt: match.share.expiresAt,
    },
  };
}

/**
 * Re-validates live Clerk identity and non-revoked, non-expired share on every session-bound request.
 * Immediately marks active sessions `blocked` (preserving existing answers) if access was revoked or expired.
 */
export async function verifyPrivateSessionAccessOrBlock(session: {
  id: string;
  tenantId: string;
  interviewId: string;
  status: SessionStatus;
  interviewVisibility: InterviewVisibility;
  respondentClerkUserId: string | null;
  interviewShareId: string | null;
}): Promise<Result<void, AppError>> {
  if (session.status === 'blocked') {
    return err(
      appError(ERROR_CODES.FORBIDDEN, NEUTRAL_PRIVATE_DENIED_MESSAGE, 403, {
        reason: 'session_blocked',
      }),
    );
  }

  if (session.interviewVisibility === 'public') {
    return ok(undefined);
  }

  const db = getDb();
  const [viewer, shareRows] = await Promise.all([
    getOptionalVerifiedClerkViewer(),
    session.interviewShareId
      ? db
          .select({
            id: interviewShares.id,
            email: interviewShares.email,
            status: interviewShares.status,
            expiresAt: interviewShares.expiresAt,
          })
          .from(interviewShares)
          .where(
            and(
              eq(interviewShares.id, session.interviewShareId),
              eq(interviewShares.interviewId, session.interviewId),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  const share = shareRows[0] ?? null;
  const decision = evaluateSessionShareGuard({
    sessionStatus: session.status,
    interviewVisibility: session.interviewVisibility,
    respondentClerkUserId: session.respondentClerkUserId,
    interviewShareId: session.interviewShareId,
    viewerClerkUserId: viewer?.clerkUserId ?? null,
    viewerVerifiedEmails: viewer?.verifiedEmails ?? [],
    share,
  });

  if (decision.action === 'allow') {
    return ok(undefined);
  }

  if (decision.action === 'deny_unauthenticated') {
    return err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401));
  }

  if (decision.shouldBlockSession && session.status === 'in_progress') {
    const now = new Date();
    const [blocked] = await db
      .update(interviewSessions)
      .set({
        status: 'blocked',
        blockedAt: now,
        lastSeenAt: now,
      })
      .where(
        and(eq(interviewSessions.id, session.id), eq(interviewSessions.status, 'in_progress')),
      )
      .returning({ id: interviewSessions.id });

    invalidateLiveSessionCache(session.id);

    if (blocked) {
      await db.insert(interviewShareAuditLogs).values({
        tenantId: session.tenantId,
        interviewId: session.interviewId,
        actorClerkUserId:
          viewer?.clerkUserId ?? session.respondentClerkUserId ?? 'system:session_guard',
        action: 'session_blocked',
        emailHmac: share ? hashSessionSecret(normalizeEmailAddress(share.email)) : null,
        metadata: { sessionId: session.id, reason: decision.reason },
      });
    }
  }

  return err(
    appError(ERROR_CODES.FORBIDDEN, NEUTRAL_PRIVATE_DENIED_MESSAGE, 403, {
      reason: decision.reason,
    }),
  );
}
