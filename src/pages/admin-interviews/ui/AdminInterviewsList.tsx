'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BellRingIcon,
  CameraIcon,
  Link2Icon,
  ListChecksIcon,
  Share2Icon,
  UsersIcon,
} from 'lucide-react';
import type { SelfieMode } from '@/entities/interview';
import { LiveInterviewBadge } from '@/entities/session';
import { InterviewRowActions } from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { formatInterviewStatusLabel, formatInterviewVisibilityLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  buildPaginationPages,
} from '@/shared/ui/pagination';
import { TableCard, TableCardFooter } from '@/shared/ui/table';

export interface AdminInterviewListRowItem {
  id: string;
  tenantId?: string;
  tenantName?: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  visibility?: InterviewVisibility;
  activeShareCount?: number;
  questionCount: number;
  estimatedMinutes: number;
  sessionCount: number;
  completedCount: number;
  activeWebhookCount: number;
  selfieMode: SelfieMode;
  selfieAspectRatio: string;
}

function formatSelfieKpiSummary(mode: SelfieMode, aspectRatio: string): string {
  if (mode === 'required') {
    return `Wajib · ${aspectRatio}`;
  }
  if (mode === 'optional') {
    return `Opsional · ${aspectRatio}`;
  }
  return 'Tidak aktif';
}

const INTERVIEWS_PAGE_SIZE = 10;

export function AdminInterviewsList({
  interviews,
  showTenantBadge = false,
}: {
  interviews: AdminInterviewListRowItem[];
  showTenantBadge?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [shareTarget, setShareTarget] = useState<AdminInterviewListRowItem | null>(null);

  const totalCount = interviews.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / INTERVIEWS_PAGE_SIZE));
  const safePage = Math.min(totalPages, Math.max(1, page));

  const visibleItems = useMemo(() => {
    const start = (safePage - 1) * INTERVIEWS_PAGE_SIZE;
    return interviews.slice(start, start + INTERVIEWS_PAGE_SIZE);
  }, [interviews, safePage]);

  const rangeStart = (safePage - 1) * INTERVIEWS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalCount, safePage * INTERVIEWS_PAGE_SIZE);
  const pageItems = buildPaginationPages(safePage, totalPages);

  return (
    <TableCard>
      <GroupedList className="rounded-none bg-transparent p-0 ring-0 shadow-none">
        {visibleItems.map((item) => {
          const isPublished = item.status === 'published';
          return (
            <GroupedListItem
              key={item.id}
              interactive
              className="relative space-y-3.5 p-4 sm:p-5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <Link
                    href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                    prefetch={false}
                    className="truncate text-sm font-semibold text-foreground hover:underline after:absolute after:inset-0 after:z-0 focus-visible:outline-none"
                  >
                    {item.title}
                  </Link>
                  {showTenantBadge && item.tenantName ? (
                    <Badge variant="outline" className="font-normal">
                      {item.tenantName}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
                  <Badge variant={isPublished ? 'squircleEmerald' : 'squircleNeutral'}>
                    {formatInterviewStatusLabel(item.status)}
                  </Badge>
                  <Badge
                    variant={item.visibility === 'private' ? 'squircleAmber' : 'squircleNeutral'}
                  >
                    {item.visibility === 'private'
                      ? `${formatInterviewVisibilityLabel('private')} · ${item.activeShareCount ?? 0} akses`
                      : formatInterviewVisibilityLabel('public')}
                  </Badge>
                  <LiveInterviewBadge interviewId={item.id} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                <KpiStatTile
                  className="bg-muted/20"
                  icon={<Link2Icon className="size-4" aria-hidden="true" />}
                  label="Tautan Narasumber"
                  value={<span className="text-xs sm:text-sm">/i/{item.slug}</span>}
                />
                <KpiStatTile
                  className="bg-muted/20"
                  icon={<ListChecksIcon className="size-4" aria-hidden="true" />}
                  label="Pertanyaan & Estimasi"
                  value={`${item.questionCount} pertanyaan (${item.estimatedMinutes} mnt)`}
                />
                <KpiStatTile
                  className="bg-muted/20"
                  icon={<UsersIcon className="size-4" aria-hidden="true" />}
                  label="Sesi Jawaban"
                  value={`${item.sessionCount} sesi (${item.completedCount} selesai)`}
                />
                <KpiStatTile
                  className="bg-muted/20"
                  icon={<BellRingIcon className="size-4" aria-hidden="true" />}
                  label="Webhook Aktif"
                  value={`${item.activeWebhookCount} saluran`}
                />
                <KpiStatTile
                  className="bg-muted/20"
                  icon={<CameraIcon className="size-4" aria-hidden="true" />}
                  label="Kamera Selfie"
                  value={formatSelfieKpiSummary(item.selfieMode, item.selfieAspectRatio)}
                />
              </div>

              <div
                data-slot="interview-card-footer"
                className="relative z-10 flex items-center justify-end gap-2 border-t border-border/50 pt-3"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setShareTarget(item)}
                  className="h-10 max-md:h-11"
                >
                  <Share2Icon data-icon="inline-start" aria-hidden="true" />
                  Bagikan
                </Button>
                <InterviewRowActions
                  interviewId={item.id}
                  slug={item.slug}
                  title={item.title}
                  status={item.status}
                  visibility={item.visibility}
                  activeShareCount={item.activeShareCount}
                  sessionCount={item.sessionCount}
                  showManageLink={false}
                  onOpenShareDialog={() => setShareTarget(item)}
                />
              </div>
            </GroupedListItem>
          );
        })}
      </GroupedList>

      <TableCardFooter className="sm:px-5">
        <span>
          Menampilkan {rangeStart}-{rangeEnd} dari {totalCount} wawancara
        </span>

        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              />
            </PaginationItem>

            {pageItems.map((entry, idx) =>
              entry === 'ellipsis' ? (
                <PaginationItem key={`el-${idx}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={entry}>
                  <PaginationLink
                    isActive={entry === safePage}
                    onClick={() => setPage(entry)}
                  >
                    {entry}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}

            <PaginationItem>
              <PaginationNext
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </TableCardFooter>

      {shareTarget ? (
        <ShareInterviewDialog
          open={Boolean(shareTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setShareTarget(null);
          }}
          interviewId={shareTarget.id}
          interviewTitle={shareTarget.title}
          slug={shareTarget.slug}
          initialVisibility={shareTarget.visibility ?? 'public'}
        />
      ) : null}
    </TableCard>
  );
}
