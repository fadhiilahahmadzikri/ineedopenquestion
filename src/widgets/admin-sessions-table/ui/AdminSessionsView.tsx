'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  useAdminSessionsQuery,
  type AdminSessionListResponse,
  type AdminSessionsQueryParams,
} from '@/features/export-responses';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { Spinner } from '@/shared/ui/spinner';
import { AdminSessionsFilterBar, type InterviewOption } from './AdminSessionsFilterBar';
import { AdminSessionsTable } from './AdminSessionsTable';

interface AdminSessionsViewProps {
  initialData: AdminSessionListResponse;
  initialParams: AdminSessionsQueryParams;
  basePath: string;
  interviews?: InterviewOption[];
  lockedInterviewId?: string;
  showInterviewColumn?: boolean;
  embedded?: boolean;
  sectionTitle?: string;
  headerActions?: ReactNode;
  emptyMessage?: string;
}

export function AdminSessionsView({
  initialData,
  initialParams,
  basePath,
  interviews,
  lockedInterviewId,
  showInterviewColumn = true,
  embedded = false,
  sectionTitle,
  headerActions,
  emptyMessage,
}: AdminSessionsViewProps) {
  const [queryText, setQueryText] = useState(initialParams.query ?? '');
  const [status, setStatus] = useState(initialParams.status ?? '');
  const [interviewId, setInterviewId] = useState(
    lockedInterviewId ?? initialParams.interviewId ?? '',
  );
  const [dateFrom, setDateFrom] = useState(initialParams.dateFrom ?? '');
  const [dateTo, setDateTo] = useState(initialParams.dateTo ?? '');
  const [page, setPage] = useState(initialParams.page ?? 1);

  const debouncedQuery = useDebouncedValue(queryText, 250);
  const effectiveInterviewId = lockedInterviewId ?? interviewId;

  const currentParams: AdminSessionsQueryParams = {
    query: debouncedQuery,
    status,
    interviewId: effectiveInterviewId,
    dateFrom,
    dateTo,
    page,
  };

  const { data, isFetching } = useAdminSessionsQuery(currentParams, initialParams, initialData);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const updates: Record<string, string> = {
      q: debouncedQuery.trim(),
      status,
      ...(lockedInterviewId ? {} : { interviewId }),
      dateFrom,
      dateTo,
      page: page > 1 ? String(page) : '',
    };

    let changed = false;
    for (const [k, v] of Object.entries(updates)) {
      const existing = url.searchParams.get(k) ?? '';
      if (existing !== v) {
        changed = true;
        if (v) url.searchParams.set(k, v);
        else url.searchParams.delete(k);
      }
    }
    if (changed) {
      window.history.replaceState(null, '', url.toString());
    }
  }, [debouncedQuery, status, interviewId, dateFrom, dateTo, lockedInterviewId, page]);

  const activeData = data ?? initialData;
  const hasActiveFilters = Boolean(
    debouncedQuery.trim() || status || (!lockedInterviewId && interviewId) || dateFrom || dateTo,
  );

  function handleReset() {
    setQueryText('');
    setStatus('');
    if (!lockedInterviewId) setInterviewId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  const filterBar = (
    <AdminSessionsFilterBar
      interviews={lockedInterviewId ? undefined : interviews}
      query={queryText}
      status={status}
      interviewId={lockedInterviewId ? undefined : interviewId}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onQueryChange={(next) => {
        setQueryText(next);
        setPage(1);
      }}
      onStatusChange={(next) => {
        setStatus(next);
        setPage(1);
      }}
      onInterviewChange={(next) => {
        setInterviewId(next);
        setPage(1);
      }}
      onDateRangeChange={(next) => {
        setDateFrom(next.dateFrom);
        setDateTo(next.dateTo);
        setPage(1);
      }}
      onReset={handleReset}
    />
  );

  const tableNode = (
    <AdminSessionsTable
      sessions={activeData.items}
      totalCount={activeData.totalCount}
      page={activeData.page}
      pageSize={activeData.pageSize}
      totalPages={activeData.totalPages}
      basePath={basePath}
      hasActiveFilters={hasActiveFilters}
      showInterviewColumn={showInterviewColumn}
      embedded={embedded}
      emptyMessage={emptyMessage}
      onPageChange={setPage}
      onResetFilters={handleReset}
    />
  );

  if (embedded) {
    return (
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-4 sm:px-5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-foreground">
              {sectionTitle ?? 'Daftar Narasumber'} ({activeData.totalCount})
            </h2>
            {isFetching ? <Spinner className="size-3.5 text-muted-foreground" /> : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {filterBar}
            {headerActions ? (
              <div className="flex shrink-0 items-center gap-2">{headerActions}</div>
            ) : null}
          </div>
        </div>
        {tableNode}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {filterBar}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {isFetching ? <Spinner className="size-3.5" /> : null}
            <span>{activeData.totalCount} sesi</span>
          </div>
          {headerActions ? (
            <div className="flex shrink-0 items-center gap-2">{headerActions}</div>
          ) : null}
        </div>
      </div>
      {tableNode}
    </div>
  );
}
