'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useTable } from '@tanstack/react-table';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { HoldDistortionTableRow, HoldDistortionTableStage } from '@/shared/ui/hold-distortion';
import { DataTablePagination } from '@/shared/ui/pagination';
import {
  Table,
  TableActionsCell,
  TableActionsHead,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
} from '@/shared/ui/table';
import {
  buildSessionTableColumns,
  sessionTableFeatures,
  type AdminSessionRowItem,
} from './session-table-columns';

export type { AdminSessionRowItem };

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
  emptyMessage?: string;
  selectionMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  allVisibleSelected?: boolean;
  onEnterSelectionMode?: (sessionId: string) => void;
  onToggleSelect?: (sessionId: string) => void;
  onToggleSelectAllVisible?: () => void;
  onSelectAllActionHeader?: () => void;
  onRequestDeleteSession?: (session: AdminSessionRowItem) => void;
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
  emptyMessage = 'Belum ada jawaban wawancara yang masuk.',
  selectionMode = false,
  selectedIds,
  allVisibleSelected = false,
  onEnterSelectionMode,
  onToggleSelect,
  onToggleSelectAllVisible,
  onSelectAllActionHeader,
  onRequestDeleteSession,
  onPageChange,
  onResetFilters,
}: AdminSessionsTableProps) {
  const columns = useMemo(
    () =>
      buildSessionTableColumns({
        selectionMode,
        selectedIds,
        allVisibleSelected,
        showTenantColumn,
        showInterviewColumn,
        onToggleSelect,
        onToggleSelectAllVisible,
        onSelectAllActionHeader,
        onRequestDeleteSession,
      }),
    [
      allVisibleSelected,
      onRequestDeleteSession,
      onSelectAllActionHeader,
      onToggleSelect,
      onToggleSelectAllVisible,
      selectedIds,
      selectionMode,
      showInterviewColumn,
      showTenantColumn,
    ],
  );

  const table = useTable({
    features: sessionTableFeatures,
    data: sessions,
    columns,
    getRowId: (row) => row.id,
  });

  if (sessions.length === 0) {
    const emptyBlock = (
      <Empty className="py-12">
        <EmptyHeader>
          <EmptyMedia variant="emblem" />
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
              <Button
                type="button"
                variant="outline"
                size="default"
                className="max-md:min-h-11"
                onClick={onResetFilters}
              >
                Tampilkan Semua
              </Button>
            ) : (
              <Button
                render={<Link href={basePath} />}
                nativeButton={false}
                variant="outline"
                size="default"
                className="max-md:min-h-11"
              >
                Tampilkan Semua
              </Button>
            )}
          </EmptyContent>
        ) : null}
      </Empty>
    );

    const emptySurface = (
      <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
        {emptyBlock}
      </div>
    );

    return <TableCard>{emptySurface}</TableCard>;
  }

  const safeTotalPages = Math.max(1, totalPages);

  return (
    <TableCard>
      <HoldDistortionTableStage>
        <Table className="text-left">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b transition-colors">
                {headerGroup.headers.map((header) => {
                  const colId = header.column.id;
                  const canSort = header.column.getCanSort();
                  const isActions = colId === 'actions';
                  const isSelect = colId === 'select';
                  const hiddenMobile =
                    colId === 'interview' ||
                    colId === 'position' ||
                    colId === 'answers' ||
                    colId === 'startedDate' ||
                    colId === 'startedTime'
                      ? 'hidden sm:table-cell'
                      : '';
                  if (isActions) {
                    return (
                      <TableActionsHead
                        key={header.id}
                        forceVisible={selectionMode}
                      >
                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                      </TableActionsHead>
                    );
                  }
                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      className={cn(
                        isSelect ? 'w-10 pr-0 pl-4 sm:pl-5' : 'px-4 sm:px-5',
                        hiddenMobile,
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
                    </TableHead>
                  );
                })}
              </tr>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <HoldDistortionTableRow
                key={row.id}
                rowId={row.original.id}
                selectionMode={selectionMode}
                isSelected={selectedIds?.has(row.original.id) ?? false}
                longPressEnabled={Boolean(onEnterSelectionMode)}
                onEnterSelectionMode={onEnterSelectionMode}
                onToggleSelect={onToggleSelect}
              >
                {row.getAllCells().map((cell) => {
                  const colId = cell.column.id;
                  const isActions = colId === 'actions';
                  const isSelect = colId === 'select';
                  const hiddenMobile =
                    colId === 'interview' ||
                    colId === 'position' ||
                    colId === 'answers' ||
                    colId === 'startedDate' ||
                    colId === 'startedTime'
                      ? 'hidden sm:table-cell'
                      : '';
                  if (isActions) {
                    return (
                      <TableActionsCell key={cell.id}>
                        <table.FlexRender cell={cell} />
                      </TableActionsCell>
                    );
                  }
                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        isSelect ? 'w-10 py-3 pr-0 pl-4 sm:pl-5' : 'px-4 py-3 sm:px-5',
                        hiddenMobile,
                        colId === 'respondent' &&
                          'max-w-[18rem] overflow-hidden sm:max-w-80 md:max-w-96',
                        colId === 'tenant' && 'max-w-40 overflow-hidden',
                        colId === 'interview' && 'max-w-48 overflow-hidden sm:max-w-56',
                        colId === 'status' ||
                          colId === 'position' ||
                          colId === 'answers' ||
                          colId === 'startedDate' ||
                          colId === 'startedTime'
                          ? 'whitespace-nowrap'
                          : 'whitespace-normal',
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  );
                })}
              </HoldDistortionTableRow>
            ))}
          </TableBody>
        </Table>
      </HoldDistortionTableStage>

      <DataTablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        totalPages={safeTotalPages}
        itemLabel="sesi"
        onPageChange={onPageChange}
        getPageHref={
          onPageChange
            ? undefined
            : (targetPage) => buildPageHref(basePath, targetPage, queryParams)
        }
      />
    </TableCard>
  );
}
