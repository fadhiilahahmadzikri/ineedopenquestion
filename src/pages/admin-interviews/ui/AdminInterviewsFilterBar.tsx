'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon, XIcon } from 'lucide-react';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import { INTERVIEW_VISIBILITIES } from '@/shared/config';
import { formatInterviewStatusLabel, formatInterviewVisibilityLabel } from '@/shared/i18n';
import { Facet, type FacetGroup } from '@/shared/ui/facet';
import { Input } from '@/shared/ui/input';

interface AdminInterviewsFilterBarProps {
  tenants?: WorkspaceBasicInfo[];
  lockedTenantId?: string;
  preserveAllTenants?: boolean;
  initialTenantId?: string;
  initialQuery?: string;
  initialStatus?: string;
  initialVisibility?: string;
}

const ALL_VALUE = 'all';

export function AdminInterviewsFilterBar({
  tenants,
  lockedTenantId,
  preserveAllTenants = false,
  initialTenantId = '',
  initialQuery = '',
  initialStatus = '',
  initialVisibility = '',
}: AdminInterviewsFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '/admin';
  const searchParams = useSearchParams();
  const [queryText, setQueryText] = useState(initialQuery);

  function pushParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    for (const [key, val] of Object.entries(updates)) {
      if (val && val.trim().length > 0) {
        params.set(key, val.trim());
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  useEffect(() => {
    const normalized = queryText.trim();
    if (normalized === initialQuery.trim()) return;
    const timer = setTimeout(() => {
      pushParams({ q: normalized || null });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryText]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    pushParams({ q: queryText.trim() || null });
  }

  const tenantValue = lockedTenantId || initialTenantId || ALL_VALUE;
  const statusValue = initialStatus || ALL_VALUE;
  const visibilityValue = initialVisibility || ALL_VALUE;

  const facetGroups = useMemo<FacetGroup[]>(() => {
    const groups: FacetGroup[] = [
      {
        id: 'status',
        label: 'Status Wawancara',
        type: 'single',
        value: statusValue,
        options: [
          { value: ALL_VALUE, label: 'Semua status' },
          { value: 'published', label: formatInterviewStatusLabel('published') },
          { value: 'draft', label: formatInterviewStatusLabel('draft') },
          { value: 'archived', label: formatInterviewStatusLabel('archived') },
        ],
        onChange: (next) => pushParams({ status: next === ALL_VALUE ? null : next }),
      },
      {
        id: 'visibility',
        label: 'Akses & Visibilitas',
        type: 'single',
        value: visibilityValue,
        options: [
          { value: ALL_VALUE, label: 'Semua akses' },
          ...INTERVIEW_VISIBILITIES.map((v) => ({
            value: v,
            label: formatInterviewVisibilityLabel(v),
          })),
        ],
        onChange: (next) => pushParams({ visibility: next === ALL_VALUE ? null : next }),
      },
    ];

    if (!lockedTenantId && tenants && tenants.length > 0) {
      groups.unshift({
        id: 'tenantId',
        label: 'Tenant / Organisasi',
        type: 'single',
        value: tenantValue,
        searchable: tenants.length > 6,
        options: [
          { value: ALL_VALUE, label: 'Semua Tenant' },
          ...tenants.map((t) => ({ value: t.id, label: t.name })),
        ],
        onChange: (next) =>
          pushParams({
            tenantId:
              next && next !== ALL_VALUE
                ? next
                : preserveAllTenants
                  ? ALL_VALUE
                  : null,
          }),
      });
    }

    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedTenantId, tenants, tenantValue, statusValue, visibilityValue, preserveAllTenants]);

  const activeFacetCount =
    (statusValue !== ALL_VALUE ? 1 : 0) +
    (visibilityValue !== ALL_VALUE ? 1 : 0) +
    (!lockedTenantId && tenants && tenants.length > 0 && tenantValue !== ALL_VALUE ? 1 : 0);

  function handleResetAll() {
    setQueryText('');
    pushParams({
      q: null,
      status: null,
      visibility: null,
      tenantId: lockedTenantId
        ? lockedTenantId
        : preserveAllTenants
          ? ALL_VALUE
          : null,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 items-center gap-2">
      <div className="relative min-w-0 flex-1 sm:max-w-sm">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Cari judul atau slug wawancara..."
          className="h-10 pr-9 pl-10 max-md:h-11"
          aria-label="Cari wawancara"
        />
        {queryText ? (
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              pushParams({ q: null });
            }}
            aria-label="Hapus pencarian wawancara"
            className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <Facet
        groups={facetGroups}
        activeCount={activeFacetCount}
        onReset={handleResetAll}
        title="Filter Wawancara"
        description="Saring daftar wawancara berdasarkan status atau akses."
        triggerLabel="Filter daftar wawancara"
      />
    </form>
  );
}
