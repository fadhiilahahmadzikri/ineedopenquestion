'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { Facet, type FacetGroup } from '@/shared/ui/facet';
import { Input } from '@/shared/ui/input';

export interface InterviewOption {
  id: string;
  title: string;
}

interface AdminSessionsFilterBarProps {
  tenants?: WorkspaceBasicInfo[];
  interviews?: InterviewOption[];
  initialTenantId?: string;
  initialQuery?: string;
  initialStatus?: string;
  initialInterviewId?: string;
  initialDateFrom?: string;
  initialDateTo?: string;
  tenantId?: string;
  query?: string;
  status?: string;
  interviewId?: string;
  dateFrom?: string;
  dateTo?: string;
  onTenantChange?: (next: string) => void;
  onQueryChange?: (next: string) => void;
  onStatusChange?: (next: string) => void;
  onInterviewChange?: (next: string) => void;
  onDateRangeChange?: (next: { dateFrom: string; dateTo: string }) => void;
  onReset?: () => void;
}

const ALL_VALUE = '__all__';

export function AdminSessionsFilterBar({
  tenants,
  interviews,
  initialTenantId = '',
  initialQuery = '',
  initialStatus = '',
  initialInterviewId = '',
  initialDateFrom = '',
  initialDateTo = '',
  tenantId,
  query,
  status,
  interviewId,
  dateFrom,
  dateTo,
  onTenantChange,
  onQueryChange,
  onStatusChange,
  onInterviewChange,
  onDateRangeChange,
  onReset,
}: AdminSessionsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '/admin/sessions';
  const searchParams = useSearchParams();
  const isControlled = Boolean(onQueryChange);

  const [uncontrolledQuery, setUncontrolledQuery] = useState(initialQuery);
  const queryValue = isControlled ? (query ?? '') : uncontrolledQuery;
  const debouncedUncontrolled = useDebouncedValue(uncontrolledQuery, 250);

  const tenantValue = (isControlled ? tenantId : initialTenantId) || ALL_VALUE;
  const statusValue = (isControlled ? status : initialStatus) || ALL_VALUE;
  const interviewValue = (isControlled ? interviewId : initialInterviewId) || ALL_VALUE;
  const activeDateFrom = (isControlled ? dateFrom : initialDateFrom) ?? '';
  const activeDateTo = (isControlled ? dateTo : initialDateTo) ?? '';

  function navigateWithParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    params.delete('page');
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === ALL_VALUE) {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function applyDateRange(next: { dateFrom: string; dateTo: string }) {
    if (isControlled && onDateRangeChange) {
      onDateRangeChange(next);
    } else {
      navigateWithParams({
        dateFrom: next.dateFrom || null,
        dateTo: next.dateTo || null,
      });
    }
  }

  useEffect(() => {
    if (isControlled) return;
    if (debouncedUncontrolled.trim() === initialQuery.trim()) return;
    navigateWithParams({ q: debouncedUncontrolled.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedUncontrolled, isControlled]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isControlled) {
      navigateWithParams({ q: uncontrolledQuery.trim() || null });
    }
  }

  function handleClearQuery() {
    if (isControlled) {
      onQueryChange?.('');
    } else {
      setUncontrolledQuery('');
      navigateWithParams({ q: null });
    }
  }

  function handleResetFilters() {
    if (onReset) {
      onReset();
    } else {
      setUncontrolledQuery('');
      navigateWithParams({
        tenantId: null,
        q: null,
        status: null,
        interviewId: null,
        dateFrom: null,
        dateTo: null,
      });
    }
  }

  const normalizedTenantValue = tenantValue === 'all' ? ALL_VALUE : tenantValue;

  const facetGroups = useMemo<FacetGroup[]>(() => {
    const groups: FacetGroup[] = [];

    if (tenants && tenants.length > 0) {
      groups.push({
        id: 'tenantId',
        label: 'Tenant / Organisasi',
        type: 'single',
        value: normalizedTenantValue,
        searchable: tenants.length > 6,
        options: [
          { value: ALL_VALUE, label: 'Semua Tenant' },
          ...tenants.map((t) => ({ value: t.id, label: t.name })),
        ],
        onChange: (value) => {
          const normalized = !value || value === ALL_VALUE ? 'all' : value;
          if (isControlled && onTenantChange) {
            onTenantChange(normalized);
          } else {
            navigateWithParams({ tenantId: normalized === 'all' ? null : normalized });
          }
        },
      });
    }

    if (interviews && interviews.length > 0) {
      groups.push({
        id: 'interviewId',
        label: 'Wawancara',
        type: 'single',
        value: interviewValue,
        searchable: interviews.length > 6,
        options: [
          { value: ALL_VALUE, label: 'Semua Wawancara' },
          ...interviews.map((iv) => ({ value: iv.id, label: iv.title })),
        ],
        onChange: (value) => {
          const normalized = !value || value === ALL_VALUE ? '' : value;
          if (isControlled && onInterviewChange) {
            onInterviewChange(normalized);
          } else {
            navigateWithParams({ interviewId: normalized || null });
          }
        },
      });
    }

    groups.push(
      {
        id: 'status',
        label: 'Status Sesi',
        type: 'single',
        value: statusValue,
        options: [
          { value: ALL_VALUE, label: 'Semua Status' },
          { value: 'completed', label: 'Selesai' },
          { value: 'in_progress', label: 'Belum selesai' },
          { value: 'abandoned', label: 'Tidak dilanjutkan' },
        ],
        onChange: (value) => {
          const normalized = !value || value === ALL_VALUE ? '' : value;
          if (isControlled && onStatusChange) {
            onStatusChange(normalized);
          } else {
            navigateWithParams({ status: normalized || null });
          }
        },
      },
      {
        id: 'dateRange',
        label: 'Tanggal Sesi',
        type: 'date-range',
        dateFrom: activeDateFrom,
        dateTo: activeDateTo,
        onChange: applyDateRange,
      },
    );

    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tenants,
    interviews,
    normalizedTenantValue,
    interviewValue,
    statusValue,
    activeDateFrom,
    activeDateTo,
    isControlled,
  ]);

  const hasTenantFilter = Boolean(
    tenants && tenants.length > 0 && normalizedTenantValue !== ALL_VALUE,
  );
  const hasInterviewFilter = Boolean(
    interviews && interviews.length > 0 && interviewValue !== ALL_VALUE,
  );
  const hasDateFilter = Boolean(activeDateFrom || activeDateTo);
  const activeFacetCount =
    (hasTenantFilter ? 1 : 0) +
    (hasInterviewFilter ? 1 : 0) +
    (statusValue !== ALL_VALUE ? 1 : 0) +
    (hasDateFilter ? 1 : 0);

  return (
    <form onSubmit={handleSearchSubmit} className="flex min-w-0 flex-1 items-center gap-2">
      <div className="relative min-w-0 flex-1 sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={queryValue}
          onChange={(e) => {
            const val = e.target.value;
            if (isControlled) {
              onQueryChange?.(val);
            } else {
              setUncontrolledQuery(val);
            }
          }}
          placeholder="Cari nama atau isi jawaban..."
          className="h-10 pr-9 pl-10 max-md:h-11"
          aria-label="Cari jawaban narasumber"
        />
        {queryValue.trim() ? (
          <button
            type="button"
            onClick={handleClearQuery}
            aria-label="Hapus pencarian jawaban"
            className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <Facet
        groups={facetGroups}
        activeCount={activeFacetCount}
        onReset={handleResetFilters}
        title="Filter Jawaban"
        description="Saring jawaban masuk berdasarkan kriteria berikut."
        triggerLabel="Filter jawaban masuk"
      />
    </form>
  );
}
