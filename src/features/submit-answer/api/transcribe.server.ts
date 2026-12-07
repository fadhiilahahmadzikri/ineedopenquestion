import 'server-only';
import { classifyBinary, getQuestionLexicon } from '@/entities/interview';
import { appendSessionEvents, type SessionWithVersion } from '@/entities/session/server';
import { AUDIO_BUCKET_NAME, STT_TIMEOUT_MS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { getSttProvider } from '@/shared/lib/stt';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import type { TranscribeRequest, TranscribeResponse } from './contracts';

export async function transcribeAnswerUseCase(
  session: SessionWithVersion,
  input: TranscribeRequest,
): Promise<Result<TranscribeResponse, AppError>> {
  if (session.status !== 'in_progress') {
    return err(appError(ERROR_CODES.SESSION_CLOSED, 'Session is already closed.', 409));
  }

  const expectedPrefix = `${session.interviewId}/${session.id}/${input.answerId}.`;
  if (!input.audioPath.startsWith(expectedPrefix)) {
    return err(appError(ERROR_CODES.FORBIDDEN, 'Audio path does not belong to this session.', 403));
  }

  const question = session.definition.questions.find((q) => q.id === input.questionId);
  if (!question || question.type === 'end') {
    return err(appError(ERROR_CODES.INVALID_PATH, 'Invalid question id for transcription.', 400));
  }

  const supabase = getSupabaseSecretClient();
  const { data: downloaded, error } = await supabase.storage
    .from(AUDIO_BUCKET_NAME)
    .download(input.audioPath);

  if (error || !downloaded) {
    return err(
      appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Uploaded audio file could not be downloaded.', 404),
    );
  }

  const audioBuffer = await downloaded.arrayBuffer();
  const mime = input.mime || downloaded.type || 'audio/webm';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STT_TIMEOUT_MS);

  try {
    const provider = getSttProvider();
    const sttRes = await provider.transcribe({
      audio: audioBuffer,
      mime,
      locale: session.definition.locale,
      signal: controller.signal,
    });

    if (!sttRes.ok) {
      return sttRes;
    }

    const transcript = sttRes.value.text;
    let polarity: 'positive' | 'negative' | null = null;
    if (question.type === 'binary' && transcript) {
      const lexicon = getQuestionLexicon(session.definition.locale, question);
      const cls = classifyBinary(transcript, lexicon);
      if (cls.kind === 'match') {
        polarity = cls.polarity;
      }
    }

    await appendSessionEvents(session.id, [
      {
        type: 'stt.fallback_used',
        payload: {
          questionId: input.questionId,
          provider: provider.id,
          hasText: transcript.length > 0,
        },
      },
    ]);

    return ok({
      transcript,
      confidence: sttRes.value.confidence,
      polarity,
    });
  } finally {
    clearTimeout(timer);
  }
}
