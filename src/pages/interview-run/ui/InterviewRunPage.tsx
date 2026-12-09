import { redirect } from 'next/navigation';
import { listActiveAnswers } from '@/entities/answer/server';
import { readSessionCookieForSlug } from '@/entities/session/server';
import {
  resolveQuestionAudioMap,
  resolveQuestionAudioWordsMap,
} from '@/features/play-question-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getHtmlLang } from '@/shared/i18n';
import { InterviewRunClient } from './InterviewRunClient';

export async function InterviewRunPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await readSessionCookieForSlug(slug);

  if (!session || session.expired || session.interviewSlug !== slug) {
    redirect(PAGE_ROUTES.INTERVIEW_LANDING(slug));
  }

  if (session.status === 'completed') {
    redirect(PAGE_ROUTES.INTERVIEW_DONE(slug));
  }

  const [activeAnswers, questionAudioWordsMap] = await Promise.all([
    listActiveAnswers(session.id),
    resolveQuestionAudioWordsMap(session.definition),
  ]);

  return (
    <div lang={getHtmlLang(session.definition.locale)} className="flex flex-1 flex-col">
      <InterviewRunClient
        tenantId={session.tenantId}
        sessionId={session.id}
        interviewId={session.interviewId}
        presenceKey={session.presenceKey}
        slug={slug}
        definition={session.definition}
        questionAudioMap={resolveQuestionAudioMap(slug, session.definition)}
        questionAudioWordsMap={questionAudioWordsMap}
        initialAnswers={activeAnswers}
        initialHasSelfie={Boolean(session.selfiePath)}
      />
    </div>
  );
}
