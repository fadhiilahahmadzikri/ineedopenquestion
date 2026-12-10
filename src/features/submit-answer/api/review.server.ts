import 'server-only';
import { listActiveAnswers } from '@/entities/answer/server';
import type { ReviewAnswerItem } from '@/entities/answer';
import { deriveFlow } from '@/entities/interview';
import type { SessionWithInterview } from '@/entities/session/server';
import { AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS, PENDING_STT_STALE_MS } from '@/shared/config';
import { getStorageDriverById } from '@/shared/api/server';

export async function getSessionReviewUseCase(
  session: SessionWithInterview,
): Promise<{
  items: ReviewAnswerItem[];
  stalePendingAnswerIds: string[];
}> {
  const active = await listActiveAnswers(session.id);
  const flow = deriveFlow(
    session.definition,
    active.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
  );

  const byQuestionId = new Map(active.map((a) => [a.questionId, a] as const));
  const questionById = new Map(session.definition.questions.map((q) => [q.id, q] as const));
  const items: ReviewAnswerItem[] = [];
  const stalePendingAnswerIds: string[] = [];
  const staleCutoffMs = Date.now() - PENDING_STT_STALE_MS;

  for (const qid of flow.path) {
    const question = questionById.get(qid);
    const answer = byQuestionId.get(qid);
    if (!question || question.type === 'end' || !answer) continue;

    let audioUrl: string | null = null;
    if (answer.audioPath && answer.audioStorageProvider) {
      const driverRes = getStorageDriverById(answer.audioStorageProvider);
      if (driverRes.ok) {
        const signedRes = await driverRes.value.createSignedReadUrl({
          kind: 'audio',
          key: answer.audioPath,
          expiresInSeconds: AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
        });
        if (signedRes.ok) {
          audioUrl = signedRes.value;
        }
      }
    }

    const polarityLabel =
      question.type === 'binary' && answer.polarity
        ? question[answer.polarity].label
        : null;

    if (
      answer.transcriptStatus === 'pending' &&
      answer.audioPath &&
      Date.parse(answer.createdAt) < staleCutoffMs
    ) {
      stalePendingAnswerIds.push(answer.id);
    }

    items.push({
      answerId: answer.id,
      questionId: qid,
      prompt: question.prompt,
      type: question.type,
      inputMethod: answer.inputMethod,
      degradedReason: answer.degradedReason ?? null,
      polarity: answer.polarity,
      polarityLabel,
      transcript: answer.transcript,
      transcriptStatus: answer.transcriptStatus,
      transcriptError: answer.transcriptError,
      audioUrl,
    });
  }

  return { items, stalePendingAnswerIds };
}
