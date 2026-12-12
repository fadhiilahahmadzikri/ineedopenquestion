import { notFound, redirect } from 'next/navigation';
import { resolveSelfieConfig } from '@/entities/interview';
import { requireAdminServer } from '@/features/admin-auth/server';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { resolveClerkUserProfileBestEffort } from '@/shared/auth/server';
import { API_ROUTES, PAGE_ROUTES, RESPONDENT_AGE_LIMITS } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { KpiRadialTile } from '@/shared/ui/kpi-radial-tile';
import { ExpandableTopperTitle } from '@/shared/ui/topper';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { SessionDetailBrowserShell } from './SessionDetailBrowserShell';
import { SessionRespondentKernelCard } from './SessionRespondentKernelCard';

export async function AdminSessionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams?: Promise<{ q?: string }>;
}) {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }
  const tenantScope = authRes.value.isMasterAdmin ? undefined : authRes.value.tenantId;

  const { sessionId } = await params;
  const sp = (await searchParams) ?? {};
  const initialQuery = sp.q?.trim() ?? '';

  const payload = await listSessionAnswersWithAudioUseCase(sessionId, initialQuery, tenantScope);
  if (!payload) notFound();

  const { session, totalCount, items, branchSummary } = payload;
  const clerkProfile = await resolveClerkUserProfileBestEffort(session.respondentClerkUserId);

  const metadataRespondentName =
    typeof session.metadata?.respondentName === 'string' && session.metadata.respondentName.trim()
      ? session.metadata.respondentName.trim()
      : null;
  const respondentName = metadataRespondentName ?? clerkProfile?.fullName ?? null;
  const rawRespondentAge = session.metadata?.respondentAge;
  let respondentAge: number | null = null;
  if (
    typeof rawRespondentAge === 'number' &&
    Number.isInteger(rawRespondentAge) &&
    rawRespondentAge >= RESPONDENT_AGE_LIMITS.MIN &&
    rawRespondentAge <= RESPONDENT_AGE_LIMITS.MAX
  ) {
    respondentAge = rawRespondentAge;
  } else if (typeof rawRespondentAge === 'string' && /^\d{1,3}$/.test(rawRespondentAge.trim())) {
    const parsedAge = Number.parseInt(rawRespondentAge.trim(), 10);
    if (parsedAge >= RESPONDENT_AGE_LIMITS.MIN && parsedAge <= RESPONDENT_AGE_LIMITS.MAX) {
      respondentAge = parsedAge;
    }
  }

  const targetAnswerCount =
    branchSummary.isBranchCompleted &&
    branchSummary.branchQuestionCount < branchSummary.totalBankQuestions
      ? branchSummary.branchQuestionCount
      : branchSummary.totalBankQuestions;
  const startedDateLabel = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(session.startedAt);
  const startedTimeLabel = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(session.startedAt);

  const selfieAspectRatio =
    session.selfieWidth &&
    session.selfieHeight &&
    session.selfieWidth > 0 &&
    session.selfieHeight > 0
      ? session.selfieWidth / session.selfieHeight
      : resolveSelfieConfig(session.definition).ratioValue;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-0 lg:h-full lg:min-h-0 lg:overflow-hidden">
      <AdminBreadcrumbOverride
        items={[
          { label: 'Jawaban Masuk', href: PAGE_ROUTES.ADMIN_SESSIONS },
          {
            label: session.definition.title,
            href: PAGE_ROUTES.ADMIN_INTERVIEW(session.interviewId),
          },
          { label: 'Detail Jawaban' },
        ]}
      />

      <div className="sticky top-0 z-30 shrink-0 -mx-4 bg-background px-4 md:-mx-6 md:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          <ExpandableTopperTitle
            title={session.definition.title}
            subtitle={`/i/${session.interviewSlug}`}
            className="flex-1 text-xl font-semibold tracking-tight"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 pt-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_304px] lg:overflow-hidden">
        <aside className="order-1 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:order-2 lg:flex lg:max-h-full lg:flex-col lg:self-start lg:overflow-y-auto">
          <KpiRadialTile
            label="Progres Jawaban"
            completed={branchSummary.answeredCount}
            total={targetAnswerCount}
            unitLabel="jawaban"
            tone={
              targetAnswerCount > 0 && branchSummary.answeredCount >= targetAnswerCount
                ? 'success'
                : 'neutral'
            }
            className="w-full"
          />

          <div
            data-slot="session-respondent-sticky-kernel"
            className="lg:sticky lg:top-14 lg:z-20"
          >
            <SessionRespondentKernelCard
              respondentName={respondentName}
              respondentAge={respondentAge}
              locale={session.definition.locale}
              respondentAvatarUrl={clerkProfile?.imageUrl ?? null}
              status={session.status}
              presenceKey={session.presenceKey}
              startedDateLabel={startedDateLabel}
              startedTimeLabel={startedTimeLabel}
            />
          </div>
        </aside>

        <div className="order-2 min-w-0 lg:order-1 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden">
          <SessionDetailBrowserShell
            sessionId={session.id}
            interviewSlug={session.interviewSlug}
            respondentName={respondentName}
            initialQuery={initialQuery}
            initialData={{ totalCount, items }}
            selfie={
              session.selfiePath
                ? {
                    selfieUrl: API_ROUTES.ADMIN_SESSION_SELFIE(session.id),
                    downloadUrl: API_ROUTES.ADMIN_SESSION_SELFIE(session.id, true),
                    alt: respondentName ? `Selfie ${respondentName}` : 'Selfie narasumber',
                    aspectRatio: selfieAspectRatio,
                  }
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}
