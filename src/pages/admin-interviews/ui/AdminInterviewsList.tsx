'use client';

import { useState } from 'react';
import Link from 'next/link';
import { InterviewRowActions } from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import {
  ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  PAGE_ROUTES,
  type InterviewVisibility,
} from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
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
  sessionCount: number;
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
          const isArchived = item.status === 'archived';
          return (
            <GroupedListItem
              key={item.id}
              interactive
              className={cn(
                'relative flex items-center justify-between gap-3 py-3.5 sm:py-4',
                isArchived && 'bg-muted/20 opacity-80 transition-opacity hover:opacity-100',
              )}
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <Link
                  href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                  prefetch={false}
                  className={cn(
                    'truncate text-sm font-semibold hover:underline after:absolute after:inset-0 after:z-0 focus-visible:outline-none',
                    isArchived ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  {item.title}
                </Link>
                {showTenantBadge && item.tenantName ? (
                  <Badge variant="outline" className="relative z-10 font-normal">
                    {item.tenantName}
                  </Badge>
                ) : null}
              </div>

              <div className="relative z-10 flex shrink-0 items-center justify-end">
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
