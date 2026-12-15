import { redirect } from 'next/navigation';
import { resolveIntentTransitionEnabled } from '@/entities/interview';
import { InterviewUnavailableState } from '@/entities/interview-share';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import { listActiveSocialLinks } from '@/entities/social-link/server';
import {
  resolveQuestionAudioMap,
  resolveQuestionAudioWordsMap,
} from '@/features/play-question-audio/server';
import { getOptionalVerifiedClerkViewer } from '@/shared/auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getDictionary } from '@/shared/i18n';
import { InterviewCompleteClient } from './InterviewCompleteClient';

export async function InterviewCompletePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const access = await resolveRespondentInterviewAccess(slug);
  if (access.status === 'auth_required') {
    redirect(
      `${PAGE_ROUTES.SIGN_IN}?redirect_url=${encodeURIComponent(PAGE_ROUTES.INTERVIEW_DONE(slug))}`,
    );
  }
  if (access.status === 'denied') {
    return <InterviewUnavailableState />;
  }

  const published = access.interview;
  const [socialLinks, viewer] = await Promise.all([
    listActiveSocialLinks(published.tenantId),
    getOptionalVerifiedClerkViewer(),
  ]);
  const locale = published.definition.locale;
  const t = getDictionary(locale);
  const endNode = published.definition.questions.find((q) => q.type === 'end');

  const closingAudioSrc =
    endNode?.type === 'end'
      ? (resolveQuestionAudioMap(slug, published.definition)[endNode.id] ?? null)
      : null;

  const wordsMap =
    endNode?.type === 'end'
      ? await resolveQuestionAudioWordsMap(published.definition)
      : {};
  const closingWords =
    endNode?.type === 'end' ? (wordsMap[endNode.id] ?? undefined) : undefined;

  return (
    <InterviewCompleteClient
      locale={locale}
      title={endNode?.type === 'end' ? endNode.title : t.doneDefaultTitle}
      message={endNode?.type === 'end' ? endNode.message : t.doneDefaultMessage}
      closingAudioSrc={closingAudioSrc}
      closingSrt={endNode?.type === 'end' ? endNode.promptAudioSrt : undefined}
      closingWords={closingWords}
      actionLabel={endNode?.type === 'end' ? endNode.actionLabel : undefined}
      actionUrl={endNode?.type === 'end' ? endNode.actionUrl : undefined}
      socialLinks={socialLinks}
      isAuthenticated={Boolean(viewer)}
      intentTransitionEnabled={resolveIntentTransitionEnabled(published.definition)}
    />
  );
}
