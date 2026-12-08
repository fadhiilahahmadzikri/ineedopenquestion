import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BellRingIcon, CheckCircle2Icon, Link2Icon, UsersIcon } from 'lucide-react';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { LiveInterviewBadge } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import {
  listAllInterviewDestinationLinks,
  listMaskedDestinations,
} from '@/features/archive-audio/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import { InterviewActionsMenu, InterviewBuilderForm } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';

const VALID_STATUSES = new Set<SessionStatus>(['in_progress', 'completed', 'abandoned']);
const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function AdminInterviewDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ interviewId: string }>;
  searchParams?: Promise<{
    page?: string;
    status?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
    mode?: string;
  }>;
}) {
  const { interviewId } = await params;
  const sp = (await searchParams) ?? {};
  const isEditMode = sp.mode === 'edit';
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status = sp.status && VALID_STATUSES.has(sp.status as SessionStatus)
    ? (sp.status as SessionStatus)
    : undefined;
  const query = sp.q?.trim() || undefined;
  const dateFrom = sp.dateFrom && DATE_PARAM_RE.test(sp.dateFrom) ? sp.dateFrom : undefined;
  const dateTo = sp.dateTo && DATE_PARAM_RE.test(sp.dateTo) ? sp.dateTo : undefined;

  const [interview, sessionsResult, allSessionsCount, destinations, links] = await Promise.all([
    getInterviewByIdForAdmin(interviewId),
    listSessionsForAdmin({ interviewId, status, query, dateFrom, dateTo, page }),
    listSessionsForAdmin({ interviewId, pageSize: 1 }),
    listMaskedDestinations(),
    listAllInterviewDestinationLinks(),
  ]);

  if (!interview) notFound();

  const linkedDestinationIds = links
    .filter((link) => link.interviewId === interview.id && link.isActive)
    .map((link) => link.destinationId);

  const isPublished = interview.status === 'published';
  const detailPath = PAGE_ROUTES.ADMIN_INTERVIEW(interview.id);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="sticky top-14 z-15 -mx-6 border-b border-border/60 bg-background/95 px-6 py-3 backdrop-blur-sm">
        <div className="flex flex-col gap-2">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_HOME} prefetch={false} />}>
                  Wawancara
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              {isEditMode ? (
                <>
                  <BreadcrumbItem>
                    <BreadcrumbLink
                      render={<Link href={detailPath} prefetch={false} />}
                      className="max-w-xs truncate"
                    >
                      {interview.title}
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>Ubah Pertanyaan &amp; Webhook</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              ) : (
                <BreadcrumbItem>
                  <BreadcrumbPage className="max-w-xs truncate">{interview.title}</BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h1 className="truncate text-xl font-semibold tracking-tight">{interview.title}</h1>
              <LiveInterviewBadge interviewId={interview.id} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
          <SkeuomorphicShelter size="sm" tone={isPublished ? 'success' : 'neutral'}>
            <CheckCircle2Icon className="size-4" aria-hidden="true" />
          </SkeuomorphicShelter>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Status</p>
            <Badge variant={isPublished ? 'success' : 'squircleNeutral'} className="mt-0.5">
              {formatInterviewStatusLabel(interview.status)}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
          <SkeuomorphicShelter size="sm">
            <Link2Icon className="size-4" aria-hidden="true" />
          </SkeuomorphicShelter>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Tautan</p>
            <p className="truncate font-mono text-xs font-medium text-foreground">
              /i/{interview.slug}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
          <SkeuomorphicShelter size="sm">
            <UsersIcon className="size-4" aria-hidden="true" />
          </SkeuomorphicShelter>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Sesi Masuk</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">
              {allSessionsCount.totalCount} sesi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
          <SkeuomorphicShelter size="sm" tone={linkedDestinationIds.length > 0 ? 'success' : 'neutral'}>
            <BellRingIcon className="size-4" aria-hidden="true" />
          </SkeuomorphicShelter>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">Webhook Aktif</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">
              {linkedDestinationIds.length} saluran
            </p>
          </div>
        </div>
      </div>

      {isEditMode ? (
        <InterviewBuilderForm
          interviewId={interview.id}
          initialDefinition={interview.definition}
          existingSessionCount={allSessionsCount.totalCount}
          availableDestinations={destinations}
          initialLinkedDestinationIds={linkedDestinationIds}
          actionsSlot={
            <InterviewActionsMenu
              interviewId={interview.id}
              slug={interview.slug}
              title={interview.title}
              status={interview.status}
              sessionCount={allSessionsCount.totalCount}
              isEditMode
            />
          }
        />
      ) : (
        <AdminSessionsView
          initialData={serializeAdminSessionList(sessionsResult)}
          initialParams={{ interviewId: interview.id, status, query, dateFrom, dateTo, page }}
          basePath={detailPath}
          lockedInterviewId={interview.id}
          showInterviewColumn={false}
          embedded
          sectionTitle="Daftar Narasumber"
          headerActions={
            <div className="flex items-center gap-2">
              <ExportResponsesPopover
                interviewId={interview.id}
                interviewSlug={interview.slug}
              />
              <InterviewActionsMenu
                interviewId={interview.id}
                slug={interview.slug}
                title={interview.title}
                status={interview.status}
                sessionCount={allSessionsCount.totalCount}
              />
            </div>
          }
          emptyMessage="Belum ada responden yang mengisi wawancara ini."
        />
      )}
    </div>
  );
}
