import { notFound, redirect } from 'next/navigation';
import { CalendarClockIcon } from 'lucide-react';
import { resolveSelfieConfig } from '@/entities/interview';
import { LiveSessionStatusBadge } from '@/entities/session';
import { requireAdminServer } from '@/features/admin-auth/server';
import { SessionActionsMenu } from '@/features/export-responses';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { Badge } from '@/shared/ui/badge';
import { KpiRadialTile } from '@/shared/ui/kpi-radial-tile';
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

  const isBranchAdjusted =
    branchSummary.isBranchCompleted &&
    branchSummary.branchQuestionCount < branchSummary.totalBankQuestions;
  const targetAnswerCount = isBranchAdjusted
    ? branchSummary.branchQuestionCount
    : branchSummary.totalBankQuestions;
  const branchNote = isBranchAdjusted
    ? `Jalur cabang selesai · bank ${branchSummary.totalBankQuestions} soal`
    : null;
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

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="min-w-0 text-xl font-semibold tracking-tight">
              {session.definition.title}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <LiveSessionStatusBadge status={session.status} presenceKey={session.presenceKey} />
              <Badge variant="squircleNeutral" className="tabular-nums">
                <CalendarClockIcon aria-hidden="true" />
                {startedDateLabel} · {startedTimeLabel}
              </Badge>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {respondentName ? `Narasumber: ${respondentName}` : 'Narasumber anonim'}
          </p>
        </div>

        <KpiRadialTile
          label="Progres Jawaban"
          completed={branchSummary.answeredCount}
          total={targetAnswerCount}
          unitLabel="jawaban"
          detailNote={branchNote}
          tone={
            targetAnswerCount > 0 && branchSummary.answeredCount >= targetAnswerCount
              ? 'success'
              : 'neutral'
          }
          className="w-full lg:w-auto lg:min-w-64 lg:shrink-0"
        />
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
