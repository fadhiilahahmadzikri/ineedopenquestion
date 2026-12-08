'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { LiveInterviewBadge } from '@/entities/session';
import { InterviewRowActions } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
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

export interface AdminInterviewListRowItem {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  questionCount: number;
  estimatedMinutes: number;
  sessionCount: number;
  completedCount: number;
  activeWebhookCount: number;
}

const INTERVIEWS_PAGE_SIZE = 10;

export function AdminInterviewsList({ interviews }: { interviews: AdminInterviewListRowItem[] }) {
  const [page, setPage] = useState(1);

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
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <GroupedList className="rounded-none border-0">
        {visibleItems.map((item) => {
          const isPublished = item.status === 'published';
          return (
            <GroupedListItem
              key={item.id}
              interactive
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                    prefetch={false}
                    className="truncate text-sm font-medium text-foreground hover:underline"
                  >
                    {item.title}
                  </Link>
                  <Badge variant={isPublished ? 'squircleEmerald' : 'squircleNeutral'}>
                    {formatInterviewStatusLabel(item.status)}
                  </Badge>
                  <LiveInterviewBadge interviewId={item.id} />
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-mono">/i/{item.slug}</span>
                  {' · '}
                  {item.questionCount} pertanyaan ({item.estimatedMinutes} mnt)
                  {' · '}
                  {item.sessionCount} sesi ({item.completedCount} selesai)
                  {item.activeWebhookCount > 0 ? ` · ${item.activeWebhookCount} webhook` : ''}
                </p>
              </div>

              <div className="flex shrink-0 items-center justify-end">
                <InterviewRowActions
                  interviewId={item.id}
                  slug={item.slug}
                  title={item.title}
                  status={item.status}
                  sessionCount={item.sessionCount}
                />
              </div>
            </GroupedListItem>
          );
        })}
      </GroupedList>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-card px-4 py-3 text-xs text-muted-foreground sm:px-5">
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
      </div>
    </div>
  );
}
