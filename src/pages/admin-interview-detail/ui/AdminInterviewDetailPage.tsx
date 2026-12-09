import { notFound, redirect } from 'next/navigation';
import { BellRingIcon, CheckCircle2Icon, Link2Icon, UsersIcon } from 'lucide-react';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import type { SessionStatus } from '@/entities/session';
import { LiveInterviewBadge } from '@/entities/session';
import { listSessionsForAdmin } from '@/entities/session/server';
import { requireAdminServer } from '@/features/admin-auth/server';
import {
  listAllInterviewDestinationLinks,
  listMaskedDestinations,
} from '@/features/archive-audio/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { serializeAdminSessionList } from '@/features/export-responses/server';
import {
  InterviewBuilderForm,
  InterviewFlowchartCoordinator,
} from '@/features/import-interview';
import { PAGE_ROUTES, SESSION_STATUSES } from '@/shared/config';
import { formatInterviewStatusLabel, formatInterviewVisibilityLabel } from '@/shared/i18n';
import { ERROR_CODES } from '@/shared/lib/errors';
import { Badge } from '@/shared/ui/badge';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';
import { AdminBreadcrumbOverride } from '@/widgets/admin-shell';
import { AdminInterviewDetailHeaderActions } from './AdminInterviewDetailHeaderActions';

const VALID_STATUSES = new Set<SessionStatus>(SESSION_STATUSES);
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
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }
  const admin = authRes.value;
  const tenantScope = admin.isMasterAdmin ? undefined : admin.tenantId;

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

  const interview = await getInterviewByIdForAdmin(tenantScope, interviewId);
  if (!interview) notFound();

  const [sessionsResult, allSessionsCount, destinations, links] = await Promise.all([
    listSessionsForAdmin({
      tenantId: tenantScope,
      interviewId,
      status,
      query,
      dateFrom,
      dateTo,
      page,
    }),
    listSessionsForAdmin({ tenantId: tenantScope, interviewId, pageSize: 1 }),
    listMaskedDestinations(interview.tenantId),
    listAllInterviewDestinationLinks(interview.tenantId),
  ]);

  const linkedDestinationIds = links
    .filter((link) => link.interviewId === interview.id && link.isActive)
    .map((link) => link.destinationId);

  const isPublished = interview.status === 'published';
  const detailPath = PAGE_ROUTES.ADMIN_INTERVIEW(interview.id);

  const content = (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <AdminBreadcrumbOverride
        items={
          isEditMode
            ? [
                { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
                { label: interview.title, href: detailPath },
                { label: 'Ubah Pertanyaan & Webhook' },
              ]
            : [
                { label: 'Wawancara', href: PAGE_ROUTES.ADMIN_HOME },
                { label: interview.title },
              ]
        }
      />

      <div className="sticky top-0 z-30 -mx-4 bg-background px-4 md:-mx-6 md:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">
            {interview.title}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <LiveInterviewBadge interviewId={interview.id} />
            {isEditMode ? (
              <AdminInterviewDetailHeaderActions
                interviewId={interview.id}
                slug={interview.slug}
                title={interview.title}
                status={interview.status}
                visibility={interview.visibility}
                activeShareCount={interview.activeShareCount}
                sessionCount={allSessionsCount.totalCount}
                isEditMode
              />
            ) : null}
          </div>
        </div>
      </div>

      {!isEditMode ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiStatTile
            label="Status"
            tone={isPublished ? 'success' : 'neutral'}
            icon={<CheckCircle2Icon className="size-4" aria-hidden="true" />}
            value={
              <Badge variant={isPublished ? 'success' : 'squircleNeutral'}>
                {formatInterviewStatusLabel(interview.status)}
              </Badge>
            }
          />
          <KpiStatTile
            label="Tautan"
            icon={<Link2Icon className="size-4" aria-hidden="true" />}
            value={
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs">/i/{interview.slug}</span>
                <Badge
                  variant={interview.visibility === 'private' ? 'squircleAmber' : 'squircleNeutral'}
                >
                  {interview.visibility === 'private'
                    ? `${formatInterviewVisibilityLabel('private')} · ${interview.activeShareCount} akses`
                    : formatInterviewVisibilityLabel('public')}
                </Badge>
              </div>
            }
          />
          <KpiStatTile
            label="Sesi Masuk"
            icon={<UsersIcon className="size-4" aria-hidden="true" />}
            value={<span className="tabular-nums">{allSessionsCount.totalCount} sesi</span>}
          />
          <KpiStatTile
            label="Webhook Aktif"
            tone={linkedDestinationIds.length > 0 ? 'success' : 'neutral'}
            icon={<BellRingIcon className="size-4" aria-hidden="true" />}
            value={<span className="tabular-nums">{linkedDestinationIds.length} saluran</span>}
          />
        </div>
      ) : null}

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
          initialParams={{ interviewId: interview.id, status, query, dateFrom, dateTo, page }}
          basePath={detailPath}
          lockedInterviewId={interview.id}
          showInterviewColumn={false}
          headerActions={
            <div className="flex items-center gap-2">
              <ExportResponsesPopover
                interviewId={interview.id}
                interviewSlug={interview.slug}
              />
              <AdminInterviewDetailHeaderActions
                interviewId={interview.id}
                slug={interview.slug}
                title={interview.title}
                status={interview.status}
                visibility={interview.visibility}
                activeShareCount={interview.activeShareCount}
                sessionCount={allSessionsCount.totalCount}
              />
            </div>
          }
          emptyMessage="Belum ada responden yang mengisi wawancara ini."
        />
      )}
    </div>
  );

  return isEditMode ? (
    <InterviewFlowchartCoordinator>{content}</InterviewFlowchartCoordinator>
  ) : (
    content
  );
}
