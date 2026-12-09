'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EyeIcon,
  MessageSquareTextIcon,
} from 'lucide-react';
import { LiveSessionStatusBadge } from '@/entities/session';
import { PAGE_ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { ActionIconLink } from '@/shared/ui/action-icon-button';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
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
import { RetroGhostMiniAvatar } from '@/shared/ui/retro-ghost';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

export interface AdminSessionRowItem {
  id: string;
  presenceKey?: string;
  tenantId?: string;
  tenantName?: string;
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
  showTenantColumn?: boolean;
  embedded?: boolean;
  emptyMessage?: string;
  onPageChange?: (nextPage: number) => void;
  onResetFilters?: () => void;
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});

const columnHelper = createColumnHelper<typeof features, AdminSessionRowItem>();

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

function formatSessionDate(startedAt: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(startedAt));
}

function formatSessionTime(startedAt: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(startedAt));
}

function SortIndicator({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') return <ArrowUpIcon className="size-3.5" aria-hidden="true" />;
  if (sorted === 'desc') return <ArrowDownIcon className="size-3.5" aria-hidden="true" />;
  return <ArrowUpDownIcon className="size-3.5 opacity-45" aria-hidden="true" />;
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
  showTenantColumn = false,
  embedded = false,
  emptyMessage = 'Belum ada jawaban wawancara yang masuk.',
  onPageChange,
  onResetFilters,
}: AdminSessionsTableProps) {
  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor(
          (row) => row.respondentName ?? row.firstAnswerPreview ?? 'Sesi belum berjawab',
          {
            id: 'respondent',
            header: 'Narasumber',
            cell: (info) => {
              const s = info.row.original;
              const primaryLabel = s.respondentName
                ? s.respondentName
                : s.firstAnswerPreview
                  ? `“${s.firstAnswerPreview}”`
                  : 'Sesi belum berjawab';
              const secondarySnippet =
                s.respondentName && s.firstAnswerPreview ? `“${s.firstAnswerPreview}”` : null;
              const dateLabel = formatSessionDate(s.startedAt);
              const timeLabel = formatSessionTime(s.startedAt);

              return (
                <div className="flex min-w-0 items-center gap-3.5">
                  <SkeuomorphicShelter size="lg">
                    <RetroGhostMiniAvatar className="size-8" />
                  </SkeuomorphicShelter>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Link
                      href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                      className="block truncate text-sm font-medium text-foreground hover:underline"
                    >
                      {primaryLabel}
                    </Link>
                    {secondarySnippet ? (
                      <p className="truncate text-xs text-muted-foreground">{secondarySnippet}</p>
                    ) : null}
                    <p className="truncate text-[11px] text-muted-foreground sm:hidden">
                      {s.activeAnswerCount} jawaban · {dateLabel} {timeLabel}
                    </p>
                  </div>
                </div>
              );
            },
          },
        ),
        ...(showTenantColumn
          ? [
              columnHelper.accessor((row) => row.tenantName ?? '-', {
                id: 'tenant',
                header: 'Tenant',
                cell: (info) => (
                  <Badge variant="outline" className="max-w-36 truncate font-normal">
                    {info.getValue()}
                  </Badge>
                ),
              }),
            ]
          : []),
        ...(showInterviewColumn
          ? [
              columnHelper.accessor('interviewTitle', {
                id: 'interview',
                header: 'Wawancara',
                cell: (info) => (
                  <span className="block max-w-52 truncate text-xs text-muted-foreground">
                    {info.getValue()}
                  </span>
                ),
              }),
            ]
          : []),
        columnHelper.accessor('status', {
          id: 'status',
          header: 'Status',
          cell: (info) => (
            <LiveSessionStatusBadge
              status={info.row.original.status}
              presenceKey={info.row.original.presenceKey}
            />
          ),
        }),
        columnHelper.accessor('activeAnswerCount', {
          id: 'answers',
          header: 'Jawaban',
          cell: (info) => (
            <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
              {info.getValue()} pertanyaan
            </span>
          ),
        }),
        columnHelper.accessor((row) => new Date(row.startedAt).getTime(), {
          id: 'startedDate',
          header: 'Tanggal',
          cell: (info) => (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {formatSessionDate(info.row.original.startedAt)}
            </span>
          ),
        }),
        columnHelper.accessor((row) => new Date(row.startedAt).getTime(), {
          id: 'startedTime',
          header: 'Jam',
          cell: (info) => (
            <span className="font-mono whitespace-nowrap text-xs tabular-nums text-muted-foreground">
              {formatSessionTime(info.row.original.startedAt)}
            </span>
          ),
        }),
        columnHelper.display({
          id: 'actions',
          header: () => <span className="sr-only">Aksi</span>,
          cell: (info) => (
            <div className="flex justify-end">
              <ActionIconLink
                href={PAGE_ROUTES.ADMIN_SESSION(info.row.original.id)}
                label="Lihat detail jawaban"
                icon={<EyeIcon className="size-4" aria-hidden="true" />}
              />
            </div>
          ),
        }),
      ]),
    [showInterviewColumn, showTenantColumn],
  );

  const table = useTable({
    features,
    data: sessions,
    columns,
    getRowId: (row) => row.id,
  });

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
              ? 'Ubah kata kunci pencarian atau pilih filter tanggal dan status lain.'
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
  const safeTotalPages = Math.max(1, totalPages);
  const pageItems = buildPaginationPages(page, safeTotalPages);

  const tableContent = (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border/60 bg-muted/25 text-xs font-medium text-muted-foreground">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const colId = header.column.id;
                  const canSort = header.column.getCanSort();
                  const isActions = colId === 'actions';
                  const hiddenMobile =
                    colId === 'interview' ||
                    colId === 'answers' ||
                    colId === 'startedDate' ||
                    colId === 'startedTime'
                      ? 'hidden sm:table-cell'
                      : '';
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      className={cn(
                        'px-4 py-2.5 font-medium whitespace-nowrap sm:px-5',
                        hiddenMobile,
                        isActions && 'sticky right-0 z-10 bg-card text-right',
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1.5 hover:text-foreground"
                        >
                          <table.FlexRender header={header} />
                          <SortIndicator sorted={header.column.getIsSorted()} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border/50 bg-card">
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className="group/tr transition-colors hover:bg-muted/25"
              >
                {row.getAllCells().map((cell) => {
                  const colId = cell.column.id;
                  const isActions = colId === 'actions';
                  const hiddenMobile =
                    colId === 'interview' ||
                    colId === 'answers' ||
                    colId === 'startedDate' ||
                    colId === 'startedTime'
                      ? 'hidden sm:table-cell'
                      : '';
                  return (
                    <td
                      key={cell.id}
                      className={cn(
                        'px-4 py-3 align-middle sm:px-5',
                        hiddenMobile,
                        colId === 'status' ||
                          colId === 'answers' ||
                          colId === 'startedDate' ||
                          colId === 'startedTime'
                          ? 'whitespace-nowrap'
                          : '',
                        isActions &&
                          'sticky right-0 z-10 bg-card transition-colors group-hover/tr:bg-card',
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-card px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span>
          Menampilkan {rangeStart}-{rangeEnd} dari {totalCount} sesi
        </span>

        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                disabled={page <= 1}
                href={onPageChange ? undefined : buildPageHref(basePath, Math.max(1, page - 1), queryParams)}
                onClick={onPageChange ? () => onPageChange(Math.max(1, page - 1)) : undefined}
              />
            </PaginationItem>

            {pageItems.map((item, idx) =>
              item === 'ellipsis' ? (
                <PaginationItem key={`el-${idx}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={item}>
                  <PaginationLink
                    isActive={item === page}
                    href={onPageChange ? undefined : buildPageHref(basePath, item, queryParams)}
                    onClick={onPageChange ? () => onPageChange(item) : undefined}
                  >
                    {item}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}

            <PaginationItem>
              <PaginationNext
                disabled={page >= safeTotalPages}
                href={
                  onPageChange
                    ? undefined
                    : buildPageHref(basePath, Math.min(safeTotalPages, page + 1), queryParams)
                }
                onClick={
                  onPageChange ? () => onPageChange(Math.min(safeTotalPages, page + 1)) : undefined
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </>
  );

  if (embedded) {
    return <div>{tableContent}</div>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">{tableContent}</div>
  );
}
