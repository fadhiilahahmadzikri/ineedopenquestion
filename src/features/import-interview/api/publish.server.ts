import 'server-only';
import { validateInterview } from '@/entities/interview';
import { publishInterviewVersion } from '@/entities/interview/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export async function publishInterviewUseCase(
  rawJson: unknown,
): Promise<Result<{ interviewId: string; version: number; unchanged: boolean }, AppError>> {
  const validated = validateInterview(rawJson);
  if (!validated.ok) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Interview JSON validation failed.', 422, validated.error),
    );
  }

  const published = await publishInterviewVersion(validated.value.definition);
  return ok({
    interviewId: published.interviewId,
    version: published.version,
    unchanged: published.unchanged,
  });
}
