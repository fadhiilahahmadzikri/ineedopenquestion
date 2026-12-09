import { notFound, redirect } from 'next/navigation';
import { resolveSelfieConfig } from '@/entities/interview';
import { LiveSessionStatusBadge } from '@/entities/session';
import { requireAdminServer } from '@/features/admin-auth/server';
import { SessionActionsMenu } from '@/features/export-responses';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { SessionAnswersBrowser } from '@/widgets/admin-session-viewer';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { SessionSelfieModalTrigger } from './SessionSelfieModalTrigger';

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

  const respondentName =
    typeof session.metadata?.respondentName === 'string' && session.metadata.respondentName.trim()
      ? session.metadata.respondentName.trim()
      : null;

  const answerSummaryLabel =
    branchSummary.isBranchCompleted &&
    branchSummary.branchQuestionCount < branchSummary.totalBankQuestions
      ? `${branchSummary.answeredCount} / ${branchSummary.branchQuestionCount} jawaban jalur · bank ${branchSummary.totalBankQuestions} soal`
      : `${branchSummary.answeredCount} / ${branchSummary.totalBankQuestions} jawaban`;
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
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

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight">{session.definition.title}</h1>
          <LiveSessionStatusBadge status={session.status} presenceKey={session.presenceKey} />
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {respondentName ? `Narasumber: ${respondentName}` : 'Narasumber anonim'}
          {' · '}
          {answerSummaryLabel}
          {' · '}
          {startedDateLabel} {startedTimeLabel}
        </p>
      </div>

      <SessionAnswersBrowser
        sessionId={session.id}
        initialQuery={initialQuery}
        initialData={{ totalCount, items }}
        headerActions={
          <div className="flex items-center gap-2">
            {session.selfiePath ? (
              <SessionSelfieModalTrigger
                selfieUrl={API_ROUTES.ADMIN_SESSION_SELFIE(session.id)}
                downloadUrl={API_ROUTES.ADMIN_SESSION_SELFIE(session.id, true)}
                alt={respondentName ? `Selfie ${respondentName}` : 'Selfie narasumber'}
                aspectRatio={selfieAspectRatio}
              />
            ) : null}
            <SessionActionsMenu
              sessionId={session.id}
              interviewSlug={session.interviewSlug}
              respondentName={respondentName}
            />
          </div>
        }
      />
    </div>
  );
}
