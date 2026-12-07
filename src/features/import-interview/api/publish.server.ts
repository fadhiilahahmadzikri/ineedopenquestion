import 'server-only';
import { validateInterview } from '@/entities/interview';
import { publishInterviewVersion } from '@/entities/interview/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export async function publishInterviewUseCase(
  rawJson: unknown,
  targetInterviewId?: string,
): Promise<
  Result<{ interviewId: string; version: number; unchanged: boolean; slug: string }, AppError>
> {
  const validated = validateInterview(rawJson);
  if (!validated.ok) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Interview validation failed.', 422, validated.error),
    );
  }

  const published = await publishInterviewVersion(validated.value.definition, targetInterviewId);
  if (!published.ok) {
    return published;
  }

  return ok({
    interviewId: published.value.interviewId,
    version: published.value.version,
    unchanged: published.value.unchanged,
    slug: published.value.slug,
  });
}
