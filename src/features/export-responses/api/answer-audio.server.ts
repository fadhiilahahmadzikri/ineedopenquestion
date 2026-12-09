import 'server-only';
import { streamAnswerAudioFromStorage } from '@/entities/answer/server';
import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';

export async function streamAdminAnswerAudioUseCase(input: {
  sessionId: string;
  answerId: string;
  tenantId?: string;
  rangeHeader: string | null;
  download: boolean;
}): Promise<Result<Response, AppError>> {
  return streamAnswerAudioFromStorage(input);
}
