'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import {
  useAdminSessionsQuery,
  type AdminSessionListResponse,
  type AdminSessionsQueryParams,
} from '@/features/export-responses';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { Spinner } from '@/shared/ui/spinner';
import { TableCard, TableCardToolbar } from '@/shared/ui/table';
import { AdminSessionsFilterBar, type InterviewOption } from './AdminSessionsFilterBar';
import { AdminSessionsTable } from './AdminSessionsTable';

interface AdminSessionsViewProps {
  initialData: AdminSessionListResponse;
  initialParams: AdminSessionsQueryParams;
  basePath: string;
  tenants?: WorkspaceBasicInfo[];
  interviews?: InterviewOption[];
  lockedTenantId?: string;
  lockedInterviewId?: string;
  showInterviewColumn?: boolean;
  showTenantColumn?: boolean;
  embedded?: boolean;
  headerActions?: ReactNode;
  emptyMessage?: string;
}

export function AdminSessionsView({
  initialData,
  initialParams,
  basePath,
  tenants,
  interviews,
  lockedTenantId,
  lockedInterviewId,
  showInterviewColumn = true,
  showTenantColumn = false,
  embedded = false,
  headerActions,
  emptyMessage,
}: AdminSessionsViewProps) {
  const [tenantId, setTenantId] = useState(lockedTenantId ?? initialParams.tenantId ?? 'all');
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
  const effectiveTenantId =
    lockedTenantId ?? (tenants && tenants.length > 0 ? tenantId : initialParams.tenantId);

  const currentParams: AdminSessionsQueryParams = {
    tenantId: effectiveTenantId,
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
      ...(lockedTenantId
        ? { tenantId: lockedTenantId }
        : tenants && tenants.length > 0
          ? { tenantId: tenantId || 'all' }
          : {}),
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
  }, [
    debouncedQuery,
    status,
    interviewId,
    dateFrom,
    dateTo,
    lockedInterviewId,
    lockedTenantId,
    page,
    tenantId,
    tenants,
  ]);

  const activeData = data ?? initialData;
  const hasActiveFilters = Boolean(
    (!lockedTenantId && tenants && tenants.length > 0 && tenantId && tenantId !== 'all') ||
      debouncedQuery.trim() ||
      status ||
      (!lockedInterviewId && interviewId) ||
      dateFrom ||
      dateTo,
  );

  function handleReset() {
    if (!lockedTenantId && tenants && tenants.length > 0) setTenantId('all');
    setQueryText('');
    setStatus('');
    if (!lockedInterviewId) setInterviewId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  const filterBar = (
    <AdminSessionsFilterBar
      tenants={lockedTenantId ? undefined : tenants}
      interviews={lockedInterviewId ? undefined : interviews}
      tenantId={lockedTenantId ?? tenantId}
      query={queryText}
      status={status}
      interviewId={lockedInterviewId ? undefined : interviewId}
      dateFrom={dateFrom}
      dateTo={dateTo}
      onTenantChange={(next) => {
        setTenantId(next);
        setInterviewId('');
        setPage(1);
      }}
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
      showTenantColumn={showTenantColumn}
      embedded={embedded}
      emptyMessage={emptyMessage}
      onPageChange={setPage}
      onResetFilters={handleReset}
    />
  );

  if (embedded) {
    return (
      <TableCard>
        <TableCardToolbar>
          {filterBar}
          <div className="flex shrink-0 items-center gap-2">
            {isFetching ? <Spinner className="size-3.5 text-muted-foreground" /> : null}
            {headerActions}
          </div>
        </TableCardToolbar>
        {tableNode}
      </TableCard>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {filterBar}
        {isFetching || headerActions ? (
          <div className="flex shrink-0 items-center gap-2">
            {isFetching ? <Spinner className="size-3.5 text-muted-foreground" /> : null}
            {headerActions}
          </div>
        ) : null}
      </div>
      {tableNode}
    </div>
  );
}
