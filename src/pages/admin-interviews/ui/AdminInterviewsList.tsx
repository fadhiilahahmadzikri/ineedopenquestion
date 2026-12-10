'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BellRingIcon,
  CameraIcon,
  Link2Icon,
  ListChecksIcon,
  UsersIcon,
} from 'lucide-react';
import type { SelfieMode } from '@/entities/interview';
import { LiveInterviewBadge } from '@/entities/session';
import { InterviewRowActions } from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import {
  ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  PAGE_ROUTES,
  type InterviewVisibility,
} from '@/shared/config';
import { formatInterviewStatusLabel, formatInterviewVisibilityLabel } from '@/shared/i18n';
import { useClientPagination } from '@/shared/lib/hooks';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
import { DataTablePagination } from '@/shared/ui/pagination';
import { TableCard } from '@/shared/ui/table';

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

export function AdminInterviewsList({
  interviews,
  showTenantBadge = false,
}: {
  interviews: AdminInterviewListRowItem[];
  showTenantBadge?: boolean;
}) {
  const [shareTarget, setShareTarget] = useState<AdminInterviewListRowItem | null>(null);
  const pagination = useClientPagination(interviews, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  return (
    <TableCard>
      <GroupedList className="rounded-none bg-transparent p-0 ring-0 shadow-none">
        {pagination.visibleItems.map((item) => {
          const isPublished = item.status === 'published';
          return (
            <GroupedListItem
              key={item.id}
              interactive
              className="relative space-y-2.5 py-4 sm:py-5"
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

                <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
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
              </div>

              <Accordion defaultValue={[]} className="relative z-10">
                <AccordionItem value="kpis" className="border-t border-border/50 pt-1">
                  <AccordionTrigger className="py-1.5 text-xs text-muted-foreground hover:text-foreground hover:no-underline">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
                      <span>Statistik &amp; Detail</span>
                      <span className="truncate text-[11px] font-normal text-muted-foreground tabular-nums">
                        /i/{item.slug} · {item.questionCount} pertanyaan · {item.sessionCount} sesi
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pt-2 pb-0.5">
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
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </GroupedListItem>
          );
        })}
      </GroupedList>

      <DataTablePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="wawancara"
        onPageChange={pagination.setPage}
      />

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
