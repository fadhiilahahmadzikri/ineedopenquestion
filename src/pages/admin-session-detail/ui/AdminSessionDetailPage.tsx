import { notFound, redirect } from 'next/navigation';
import {
  CalendarClockIcon,
  CheckCircle2Icon,
  ClockIcon,
  MessageSquareTextIcon,
  UserIcon,
} from 'lucide-react';
import { LiveSessionStatusBadge } from '@/entities/session';
import { requireAdminServer } from '@/features/admin-auth/server';
import { SessionActionsMenu } from '@/features/export-responses';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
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

  const { session, totalCount, items } = payload;

  const respondentName =
    typeof session.metadata?.respondentName === 'string' && session.metadata.respondentName.trim()
      ? session.metadata.respondentName.trim()
      : null;

  const totalQuestions = session.definition.questions.filter((q) => q.type !== 'end').length;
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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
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
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">{session.definition.title}</h1>
          <p className="text-sm text-muted-foreground">
            {respondentName ? `Narasumber: ${respondentName}` : 'Narasumber anonim'}
            {' · '}
            {totalQuestions} pertanyaan wawancara
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiStatTile
          label="Status"
          tone={session.status === 'completed' ? 'success' : 'neutral'}
          icon={
            session.status === 'completed' ? (
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
            ) : (
              <ClockIcon className="size-4" aria-hidden="true" />
            )
          }
          value={
            <LiveSessionStatusBadge status={session.status} presenceKey={session.presenceKey} />
          }
        />
        <KpiStatTile
          label="Narasumber"
          icon={<UserIcon className="size-4" aria-hidden="true" />}
          value={respondentName ?? 'Anonim'}
        />
        <KpiStatTile
          label="Jawaban Terisi"
          icon={<MessageSquareTextIcon className="size-4" aria-hidden="true" />}
          value={
            <span className="tabular-nums">
              {totalCount} / {totalQuestions} pertanyaan
            </span>
          }
        />
        <KpiStatTile
          label="Waktu Mulai"
          icon={<CalendarClockIcon className="size-4" aria-hidden="true" />}
          value={
            <span className="tabular-nums">
              {startedDateLabel} · <span className="tabular-nums">{startedTimeLabel}</span>
            </span>
          }
        />
      </div>

      <SessionAnswersBrowser
        sessionId={session.id}
        initialQuery={initialQuery}
        initialData={{ totalCount, items }}
        headerActions={
          <SessionActionsMenu
            sessionId={session.id}
            interviewSlug={session.interviewSlug}
            respondentName={respondentName}
          />
        }
      />

      {session.selfiePath ? (
        <div className="flex justify-end pt-1">
          <SessionSelfieModalTrigger
            selfieUrl={API_ROUTES.ADMIN_SESSION_SELFIE(session.id)}
            alt={respondentName ? `Selfie ${respondentName}` : 'Selfie narasumber'}
          />
        </div>
      ) : null}
    </div>
  );
}
