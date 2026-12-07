import { notFound } from 'next/navigation';
import { estimateInterviewMinutes } from '@/entities/interview';
import { getPublishedInterviewBySlug } from '@/entities/interview/server';
import { readSessionCookieForSlug } from '@/entities/session/server';
import { ConsentForm } from '@/features/start-interview';
import { getHtmlLang } from '@/shared/i18n';

export async function InterviewLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const published = await getPublishedInterviewBySlug(slug);
  if (!published) {
    notFound();
  }

  const existing = await readSessionCookieForSlug(slug);
  let existingSessionState: 'none' | 'in_progress' | 'completed' = 'none';
  if (existing && !existing.expired && existing.interviewSlug === slug) {
    if (existing.status === 'completed') {
      existingSessionState = 'completed';
    } else if (existing.status === 'in_progress') {
      existingSessionState = 'in_progress';
    }
  }

  const def = published.definition;

  return (
    <div lang={getHtmlLang(def.locale)} className="flex flex-1 flex-col justify-center py-4">
      <ConsentForm
        slug={def.slug}
        title={def.title}
        description={def.description}
        estimatedMinutes={def.estimatedMinutes ?? estimateInterviewMinutes(def)}
        locale={def.locale}
        consent={def.settings.consent}
        collectRespondentName={Boolean(def.settings.collectRespondentName)}
        existingSessionState={existingSessionState}
      />
    </div>
  );
}
