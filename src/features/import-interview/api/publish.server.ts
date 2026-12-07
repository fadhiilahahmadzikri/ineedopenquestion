import 'server-only';
import { validateInterview } from '@/entities/interview';
import { saveInterviewDefinition } from '@/entities/interview/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export async function publishInterviewUseCase(
  rawJson: unknown,
  targetInterviewId?: string,
): Promise<Result<{ interviewId: string; slug: string }, AppError>> {
  const validated = validateInterview(rawJson);
  if (!validated.ok) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Interview validation failed.', 422, validated.error),
    );
  }

  const saved = await saveInterviewDefinition(validated.value.definition, targetInterviewId);
  if (!saved.ok) {
    return saved;
  }

  return ok({
    interviewId: saved.value.interviewId,
    slug: saved.value.slug,
  });
}
