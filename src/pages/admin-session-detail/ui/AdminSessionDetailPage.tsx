import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SessionActionsMenu } from '@/features/export-responses';
import { listSessionAnswersWithAudioUseCase } from '@/features/export-responses/server';
import { PAGE_ROUTES } from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { SessionAnswersBrowser } from '@/widgets/admin-session-viewer';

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

  const statusDotClass =
    session.status === 'completed'
      ? 'size-1.5 rounded-full bg-emerald-500'
      : session.status === 'in_progress'
        ? 'size-1.5 rounded-full bg-amber-400'
        : 'size-1.5 rounded-full bg-muted-foreground/60';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-4">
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

        <div className="min-w-0 space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">{session.definition.title}</h1>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            {respondentName ? (
              <>
                <span className="font-medium text-foreground">{respondentName}</span>
                <span>·</span>
              </>
            ) : null}
            <span className="inline-flex items-center gap-1.5 text-foreground/90">
              <span className={statusDotClass} aria-hidden="true" />
              {formatSessionStatusLabel(session.status)}
            </span>
            <span>·</span>
            <span>Dimulai {session.startedAt.toLocaleString('id-ID')}</span>
          </p>
        </div>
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
    </div>
  );
}
