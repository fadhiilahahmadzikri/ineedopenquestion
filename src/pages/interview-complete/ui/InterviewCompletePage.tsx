import { getPublishedInterviewBySlug } from '@/entities/interview/server';
import {
  resolveQuestionAudioMap,
  resolveQuestionAudioWordsMap,
} from '@/features/play-question-audio/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getDictionary } from '@/shared/i18n';
import { InterviewCompleteClient } from './InterviewCompleteClient';

export async function InterviewCompletePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const published = await getPublishedInterviewBySlug(slug);
  const locale = published?.definition.locale ?? 'id-ID';
  const t = getDictionary(locale);
  const endNode = published?.definition.questions.find((q) => q.type === 'end');

  const closingAudioSrc =
    published && endNode?.type === 'end'
      ? (resolveQuestionAudioMap(slug, published.definition)[endNode.id] ?? null)
      : null;

  const wordsMap =
    published && endNode?.type === 'end'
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
      homeHref={PAGE_ROUTES.INTERVIEW_LANDING(slug)}
      homeLabel={t.appName}
    />
  );
}
