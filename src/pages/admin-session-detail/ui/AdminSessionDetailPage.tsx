import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CalendarClockIcon,
  CheckCircle2Icon,
  ClockIcon,
  MessageSquareTextIcon,
  UserIcon,
} from 'lucide-react';
import { LiveSessionStatusBadge } from '@/entities/session';
import { SessionActionsMenu } from '@/features/export-responses';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
import { SessionAnswersBrowser } from '@/widgets/admin-session-viewer';
import { SessionSelfieModalTrigger } from './SessionSelfieModalTrigger';

export async function AdminSessionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams?: Promise<{ q?: string }>;
}) {
  const { sessionId } = await params;
  const sp = (await searchParams) ?? {};
  const initialQuery = sp.q?.trim() ?? '';

  const payload = await listSessionAnswersWithAudioUseCase(sessionId, initialQuery);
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
      <div className="flex flex-col gap-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_SESSIONS} />}>
                Jawaban Masuk
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(session.interviewId)} />}
                className="max-w-xs truncate"
              >
                {session.definition.title}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Detail Jawaban</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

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
              {startedDateLabel} · <span className="font-mono">{startedTimeLabel}</span>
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
