'use client';

import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, EyeIcon, MessageSquareTextIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';

export interface AdminSessionRowItem {
  id: string;
  interviewTitle: string;
  status: string;
  respondentName: string | null;
  firstAnswerPreview: string | null;
  activeAnswerCount: number;
  startedAt: Date | string;
}

interface AdminSessionsTableProps {
  sessions: AdminSessionRowItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  basePath: string;
  queryParams?: Record<string, string | undefined>;
  hasActiveFilters?: boolean;
  showInterviewColumn?: boolean;
  embedded?: boolean;
  emptyMessage?: string;
  onPageChange?: (nextPage: number) => void;
  onResetFilters?: () => void;
}

function buildPageHref(
  basePath: string,
  page: number,
  queryParams?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  if (queryParams) {
    for (const [k, v] of Object.entries(queryParams)) {
      if (v) params.set(k, v);
    }
  }
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function statusDotClass(status: string): string {
  if (status === 'completed') return 'size-1.5 rounded-full bg-emerald-500';
  if (status === 'in_progress') return 'size-1.5 rounded-full bg-amber-400';
  return 'size-1.5 rounded-full bg-muted-foreground/60';
}

export function AdminSessionsTable({
  sessions,
  totalCount,
  page,
  pageSize,
  totalPages,
  basePath,
  queryParams,
  hasActiveFilters = false,
  showInterviewColumn = true,
  embedded = false,
  emptyMessage = 'Belum ada jawaban wawancara yang masuk.',
  onPageChange,
  onResetFilters,
}: AdminSessionsTableProps) {
  if (sessions.length === 0) {
    const emptyBlock = (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareTextIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            {hasActiveFilters ? 'Tidak ada hasil yang cocok' : 'Belum ada jawaban'}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveFilters
              ? 'Ubah kata kunci pencarian atau pilih filter status lain.'
              : emptyMessage}
          </EmptyDescription>
        </EmptyHeader>
        {hasActiveFilters ? (
          <EmptyContent>
            {onResetFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={onResetFilters}>
                Tampilkan Semua
              </Button>
            ) : (
              <Button render={<Link href={basePath} />} nativeButton={false} variant="outline" size="sm">
                Tampilkan Semua
              </Button>
            )}
          </EmptyContent>
        ) : null}
      </Empty>
    );

    return embedded ? (
      emptyBlock
    ) : (
      <div className="rounded-2xl border border-border/60 bg-card">{emptyBlock}</div>
    );
  }

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalCount, page * pageSize);

  const listContent = (
    <>
      {sessions.map((s) => {
        const primaryLabel = s.respondentName
          ? s.respondentName
          : s.firstAnswerPreview
            ? `“${s.firstAnswerPreview}”`
            : 'Sesi belum berjawab';

        const secondarySnippet =
          s.respondentName && s.firstAnswerPreview ? `“${s.firstAnswerPreview}”` : null;

        return (
          <GroupedListItem
            key={s.id}
            interactive
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                  className="truncate text-sm font-medium text-foreground hover:underline"
                >
                  {primaryLabel}
                </Link>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className={statusDotClass(s.status)} aria-hidden="true" />
                  {formatSessionStatusLabel(s.status)}
                </span>
              </div>

              <p className="truncate text-xs text-muted-foreground">
                {showInterviewColumn ? `${s.interviewTitle} · ` : ''}
                {s.activeAnswerCount} pertanyaan · {new Date(s.startedAt).toLocaleString('id-ID')}
                {secondarySnippet ? ` · ${secondarySnippet}` : ''}
              </p>
            </div>

            <div className="flex shrink-0 items-center justify-end">
              <ActionIconLink
                href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                label="Lihat detail jawaban"
                icon={<EyeIcon className="size-4" aria-hidden="true" />}
              />
            </div>
          </GroupedListItem>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span>
          Menampilkan {rangeStart}-{rangeEnd} dari {totalCount} sesi
        </span>

        {totalPages > 1 ? (
          <div className="flex items-center gap-1.5">
            {onPageChange ? (
              <>
                <ActionIconButton
                  label="Halaman sebelumnya"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => onPageChange(Math.max(1, page - 1))}
                  icon={<ChevronLeftIcon className="size-4" aria-hidden="true" />}
                />
                <span className="px-1">
                  {page} / {totalPages}
                </span>
                <ActionIconButton
                  label="Halaman berikutnya"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                  icon={<ChevronRightIcon className="size-4" aria-hidden="true" />}
                />
              </>
            ) : (
              <>
                <Button
                  render={<Link href={buildPageHref(basePath, Math.max(1, page - 1), queryParams)} />}
                  nativeButton={false}
                  variant="outline"
                  size="icon-sm"
                  aria-label="Halaman sebelumnya"
                  aria-disabled={page <= 1}
                  className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
                >
                  <ChevronLeftIcon className="size-4" aria-hidden="true" />
                </Button>
                <span className="px-1">
                  {page} / {totalPages}
                </span>
                <Button
                  render={
                    <Link href={buildPageHref(basePath, Math.min(totalPages, page + 1), queryParams)} />
                  }
                  nativeButton={false}
                  variant="outline"
                  size="icon-sm"
                  aria-label="Halaman berikutnya"
                  aria-disabled={page >= totalPages}
                  className={page >= totalPages ? 'pointer-events-none opacity-50' : undefined}
                >
                  <ChevronRightIcon className="size-4" aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </>
  );

  if (embedded) {
    return <div className="flex flex-col gap-[2px] bg-border/40">{listContent}</div>;
  }

  return <GroupedList>{listContent}</GroupedList>;
}
