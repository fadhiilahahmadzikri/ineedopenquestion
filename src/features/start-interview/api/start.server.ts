import 'server-only';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import { appendSessionEvents, createSessionRecord } from '@/entities/session/server';
import { generateSessionSecret, hashSessionSecret } from '@/shared/lib/crypto';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { StartSessionRequest } from './contracts';

export async function startSessionUseCase(
  input: StartSessionRequest,
  userAgent: string | null,
): Promise<Result<{ sessionId: string; tokenSecret: string }, AppError>> {
  const access = await resolveRespondentInterviewAccess(input.slug, { acceptInvite: true });
  if (access.status === 'auth_required') {
    return err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401));
  }
  if (access.status === 'denied') {
    return err(
      appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Interview not found or unpublished.', 404),
    );
  }
  const interview = access.interview;

  if (input.consent.version !== interview.definition.settings.consent.version) {
    return err(
      appError(
        ERROR_CODES.CONSENT_REQUIRED,
        'Consent version mismatch; please reload and accept the latest notice.',
        400,
      ),
    );
  }

  const tokenSecret = generateSessionSecret();
  const tokenHash = hashSessionSecret(tokenSecret);

  const created = await createSessionRecord({
    interviewId: interview.interviewId,
    tokenHash,
    locale: interview.definition.locale,
    consentTextVersion: input.consent.version,
    userAgent,
    capability: input.capability,
    metadata: input.metadata ?? {},
    respondentClerkUserId:
      access.status === 'private_allowed' ? access.viewer.clerkUserId : null,
    interviewShareId: access.status === 'private_allowed' ? access.share.id : null,
  });

  await appendSessionEvents(created.id, [
    {
      type: 'session.started',
      payload: {
        interviewId: interview.interviewId,
        locale: interview.definition.locale,
      },
    },
  ]);

  return ok({ sessionId: created.id, tokenSecret });
}
