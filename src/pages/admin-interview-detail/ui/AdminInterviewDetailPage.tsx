import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon } from 'lucide-react';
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
import { ActionIconLink } from '@/shared/ui/action-icon-button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';

const VALID_STATUSES = new Set<SessionStatus>(['in_progress', 'completed', 'abandoned']);

export async function AdminInterviewDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ interviewId: string }>;
  searchParams?: Promise<{ page?: string; status?: string; q?: string; mode?: string }>;
}) {
  const { interviewId } = await params;
  const sp = (await searchParams) ?? {};
  const isEditMode = sp.mode === 'edit';
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const status = sp.status && VALID_STATUSES.has(sp.status as SessionStatus)
    ? (sp.status as SessionStatus)
    : undefined;
  const query = sp.q?.trim() || undefined;

  const [interview, sessionsResult, allSessionsCount, destinations, links] = await Promise.all([
    getInterviewByIdForAdmin(interviewId),
    listSessionsForAdmin({ interviewId, status, query, page }),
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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}>
                Wawancara
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            {isEditMode ? (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    render={<Link href={detailPath} />}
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

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">{interview.title}</h1>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono">/i/{interview.slug}</span>
              <span>·</span>
              <span>{allSessionsCount.totalCount} sesi</span>
              <span>·</span>
              <span>{linkedDestinationIds.length} webhook aktif</span>
              <LiveInterviewBadge interviewId={interview.id} />
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/90">
              <span
                className={
                  isPublished
                    ? 'size-2 rounded-full bg-emerald-500'
                    : 'size-2 rounded-full bg-muted-foreground/60'
                }
                aria-hidden="true"
              />
              {formatInterviewStatusLabel(interview.status)}
            </span>

            {isEditMode && (
              <>
                <ActionIconLink
                  href={detailPath}
                  label="Kembali ke daftar jawaban"
                  variant="outline"
                  size="icon"
                  className="max-md:size-11 md:size-9"
                  icon={<ArrowLeftIcon className="size-4" aria-hidden="true" />}
                />
                <InterviewActionsMenu
                  interviewId={interview.id}
                  slug={interview.slug}
                  title={interview.title}
                  status={interview.status}
                  sessionCount={allSessionsCount.totalCount}
                  isEditMode
                />
              </>
            )}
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
        />
      ) : (
        <AdminSessionsView
          initialData={serializeAdminSessionList(sessionsResult)}
          initialParams={{ interviewId: interview.id, status, query, page }}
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
