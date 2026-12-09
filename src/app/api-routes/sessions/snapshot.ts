import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { listActiveAnswers } from '@/entities/answer/server';
import { deriveFlow } from '@/entities/interview';
import { resolveQuestionAudioMap } from '@/features/play-question-audio/server';
import { getRequestId, problemResponse, requireRespondentSession } from '../_lib/handler';

export async function getSessionSnapshotHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId);
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const session = auth.value;
  const answers = await listActiveAnswers(session.id);
  const flow = deriveFlow(
    session.definition,
    answers.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
  );

  return NextResponse.json({
    sessionId: session.id,
    status: session.status,
    locale: session.locale,
    selfieCaptured: Boolean(session.selfiePath),
    definition: session.definition,
    questionAudioMap: resolveQuestionAudioMap(session.interviewSlug, session.definition),
    answers,
    flow,
  });
}
