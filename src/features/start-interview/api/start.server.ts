import 'server-only';
import { getPublishedInterviewBySlug } from '@/entities/interview/server';
import { appendSessionEvents, createSessionRecord } from '@/entities/session/server';
import { generateSessionSecret, hashSessionSecret } from '@/shared/lib/crypto';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { StartSessionRequest } from './contracts';

export async function startSessionUseCase(
  input: StartSessionRequest,
  userAgent: string | null,
): Promise<Result<{ sessionId: string; tokenSecret: string }, AppError>> {
  const interview = await getPublishedInterviewBySlug(input.slug);
  if (!interview) {
    return err(
      appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Interview not found or unpublished.', 404),
    );
  }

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
    interviewVersionId: interview.versionId,
    tokenHash,
    locale: interview.definition.locale,
    consentTextVersion: input.consent.version,
    userAgent,
    capability: input.capability,
    metadata: input.metadata ?? {},
  });

  await appendSessionEvents(created.id, [
    {
      type: 'session.started',
      payload: {
        interviewId: interview.interviewId,
        version: interview.version,
        locale: interview.definition.locale,
      },
    },
  ]);

  return ok({ sessionId: created.id, tokenSecret });
}
