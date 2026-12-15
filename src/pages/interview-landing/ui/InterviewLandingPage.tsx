import { redirect } from 'next/navigation';
import { estimateInterviewMinutes, resolveIntentTransitionEnabled } from '@/entities/interview';
import { InterviewUnavailableState } from '@/entities/interview-share';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import { readSessionCookieForSlug } from '@/entities/session/server';
import { ConsentForm } from '@/features/start-interview';
import { getOptionalVerifiedClerkViewer } from '@/shared/auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getHtmlLang } from '@/shared/i18n';

export async function InterviewLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const access = await resolveRespondentInterviewAccess(slug, { acceptInvite: true });
  if (access.status === 'auth_required') {
    redirect(
      `${PAGE_ROUTES.SIGN_IN}?redirect_url=${encodeURIComponent(PAGE_ROUTES.INTERVIEW_LANDING(slug))}`,
    );
  }
  if (access.status === 'denied') {
    return <InterviewUnavailableState />;
  }

  const published = access.interview;
  const [existing, viewer] = await Promise.all([
    readSessionCookieForSlug(slug),
    getOptionalVerifiedClerkViewer(),
  ]);
  let existingSessionState: 'none' | 'in_progress' | 'completed' = 'none';
  if (existing && !existing.expired && existing.interviewSlug === slug) {
    const ownerMatches =
      access.status === 'public' ||
      existing.respondentClerkUserId === access.viewer.clerkUserId;
    if (ownerMatches && existing.status !== 'blocked') {
      if (existing.status === 'completed') {
        existingSessionState = 'completed';
      } else if (existing.status === 'in_progress') {
        existingSessionState = 'in_progress';
      }
    }
  }

  const def = published.definition;

  return (
    <div lang={getHtmlLang(def.locale)} className="flex flex-1 flex-col py-2 sm:py-4">
      <ConsentForm
        slug={def.slug}
        title={def.title}
        description={def.description}
        estimatedMinutes={def.estimatedMinutes ?? estimateInterviewMinutes(def)}
        locale={def.locale}
        consent={def.settings.consent}
        collectRespondentName={Boolean(def.settings.collectRespondentName)}
        collectRespondentAge={Boolean(def.settings.collectRespondentAge)}
        intentTransitionEnabled={resolveIntentTransitionEnabled(def)}
        existingSessionState={existingSessionState}
        isAuthenticated={Boolean(viewer)}
      />
    </div>
  );
}
