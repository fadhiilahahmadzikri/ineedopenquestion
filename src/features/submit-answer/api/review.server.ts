import 'server-only';
import { listActiveAnswers } from '@/entities/answer/server';
import type { ReviewAnswerItem } from '@/entities/answer';
import { deriveFlow } from '@/entities/interview';
import type { SessionWithInterview } from '@/entities/session/server';
import {
  AUDIO_BUCKET_NAME,
  AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
} from '@/shared/config';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';

export async function getSessionReviewUseCase(
  session: SessionWithInterview,
): Promise<{ items: ReviewAnswerItem[] }> {
  const active = await listActiveAnswers(session.id);
  const flow = deriveFlow(
    session.definition,
    active.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
  );

  const byQuestionId = new Map(active.map((a) => [a.questionId, a] as const));
  const questionById = new Map(session.definition.questions.map((q) => [q.id, q] as const));
  const supabase = getSupabaseSecretClient();
  const items: ReviewAnswerItem[] = [];

  for (const qid of flow.path) {
    const question = questionById.get(qid);
    const answer = byQuestionId.get(qid);
    if (!question || question.type === 'end' || !answer) continue;

    let audioUrl: string | null = null;
    if (answer.audioPath) {
      const { data } = await supabase.storage
        .from(AUDIO_BUCKET_NAME)
        .createSignedUrl(answer.audioPath, AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS);
      audioUrl = data?.signedUrl ?? null;
    }

    const polarityLabel =
      question.type === 'binary' && answer.polarity
        ? question[answer.polarity].label
        : null;

    items.push({
      questionId: qid,
      prompt: question.prompt,
      type: question.type,
      inputMethod: answer.inputMethod,
      polarity: answer.polarity,
      polarityLabel,
      transcript: answer.transcript,
      audioUrl,
    });
  }

  return { items };
}
