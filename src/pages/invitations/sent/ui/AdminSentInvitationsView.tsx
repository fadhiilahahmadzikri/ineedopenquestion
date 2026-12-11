'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircleIcon,
  BanIcon,
  CheckSquareIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import {
  bulkRevokeInterviewSharesClient,
  resendInterviewShareClient,
  revokeInterviewShareClient,
  type SentInvitationListItem,
  type SentInvitationsOverview,
} from '@/features/share-interview';
import { ApiHttpError } from '@/shared/api';
import { INTERVIEW_SHARE_STATUSES, PAGE_ROUTES } from '@/shared/config';
import { formatShareStatusLabel } from '@/shared/i18n';
import { useIsMobile } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { Facet, type FacetGroup } from '@/shared/ui/facet';
import { Input } from '@/shared/ui/input';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';
import { TableCard } from '@/shared/ui/table';
import { BulkSelectionTopper } from '@/shared/ui/topper';
import { AdminSentInvitationsTable } from './AdminSentInvitationsTable';

interface AdminSentInvitationsViewProps {
  overview: SentInvitationsOverview;
  interviews: Array<{ id: string; title: string }>;
  tenants?: WorkspaceBasicInfo[];
  initialFilters: {
    tenantId?: string;
    interviewId?: string;
    status?: string;
    query?: string;
  };
  showTenantColumn: boolean;
}

const ALL_VALUE = 'all';

export function AdminSentInvitationsView({
  overview,
  interviews,
  tenants,
  initialFilters,
  showTenantColumn,
}: AdminSentInvitationsViewProps) {
  const router = useRouter();
  const pathname = usePathname() ?? PAGE_ROUTES.ADMIN_INVITATIONS;
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const [queryText, setQueryText] = useState(initialFilters.query ?? '');
  const [resendingShareId, setResendingShareId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [localSelectionMode, setLocalSelectionMode] = useState(false);
  const [selectedShareIds, setSelectedShareIds] = useState<string[]>([]);
  const [pendingRevokeTargets, setPendingRevokeTargets] = useState<
    SentInvitationListItem[] | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function pushParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    for (const [key, val] of Object.entries(updates)) {
      if (val && val.trim().length > 0 && val !== ALL_VALUE) {
        params.set(key, val.trim());
      } else {
        params.delete(key);
      }
    }
    params.delete('page');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  useEffect(() => {
    const normalized = queryText.trim();
    if (normalized === (initialFilters.query ?? '').trim()) return;
    const timer = setTimeout(() => {
      pushParams({ q: normalized || null });
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryText]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    pushParams({ q: queryText.trim() || null });
  }

  function handleResetAll() {
    setQueryText('');
    pushParams({
      q: null,
      status: null,
      interviewId: null,
      tenantId: tenants && tenants.length > 0 ? 'all' : null,
    });
  }

  async function handleResend(item: SentInvitationListItem) {
    setActionError(null);
    setResendingShareId(item.shareId);
    try {
      await resendInterviewShareClient(item.interviewId, item.shareId);
      toast.success(`Undangan ke ${item.email} dijadwalkan untuk dikirim ulang.`);
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menjadwalkan pengiriman ulang email.';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setResendingShareId(null);
    }
  }

  const mutableItems = useMemo(
    () => overview.items.filter((item) => item.status !== 'revoked'),
    [overview.items],
  );
  const mutableIdSet = useMemo(
    () => new Set(mutableItems.map((item) => item.shareId)),
    [mutableItems],
  );
  const activeSelectedIds = useMemo(
    () => selectedShareIds.filter((id) => mutableIdSet.has(id)),
    [mutableIdSet, selectedShareIds],
  );
  const activeSelectedSet = useMemo(() => new Set(activeSelectedIds), [activeSelectedIds]);
  const selectionMode = (localSelectionMode || activeSelectedIds.length > 0) && mutableItems.length > 0;
  const allMutableSelected =
    mutableItems.length > 0 && mutableItems.every((item) => activeSelectedSet.has(item.shareId));
  const selectedMutableItems = useMemo(
    () => mutableItems.filter((item) => activeSelectedSet.has(item.shareId)),
    [activeSelectedSet, mutableItems],
  );

  function enterSelectionWithId(shareId: string) {
    if (!mutableIdSet.has(shareId)) return;
    setLocalSelectionMode(true);
    setSelectedShareIds((prev) => (prev.includes(shareId) ? prev : [...prev, shareId]));
  }

  function toggleSelectId(shareId: string) {
    if (!mutableIdSet.has(shareId)) return;
    setSelectedShareIds((prev) =>
      prev.includes(shareId) ? prev.filter((id) => id !== shareId) : [...prev, shareId],
    );
  }

  function toggleSelectGroup(groupIds: readonly string[]) {
    const validIds = groupIds.filter((id) => mutableIdSet.has(id));
    if (validIds.length === 0) return;
    setLocalSelectionMode(true);
    setSelectedShareIds((prev) => {
      const prevSet = new Set(prev);
      const everyGroupSelected = validIds.every((id) => prevSet.has(id));
      if (everyGroupSelected) {
        const removeSet = new Set(validIds);
        return prev.filter((id) => !removeSet.has(id));
      }
      return [...new Set([...prev, ...validIds])];
    });
  }

  function toggleSelectAllMutable() {
    if (allMutableSelected) {
      setSelectedShareIds([]);
      return;
    }
    setLocalSelectionMode(true);
    setSelectedShareIds(mutableItems.map((item) => item.shareId));
  }

  function clearSelection() {
    setLocalSelectionMode(false);
    setSelectedShareIds([]);
  }

  async function confirmRevoke() {
    if (!pendingRevokeTargets || pendingRevokeTargets.length === 0) return;
    setActionError(null);
    setRevoking(true);
    try {
      const groupedByInterview = new Map<string, string[]>();
      for (const item of pendingRevokeTargets) {
        const bucket = groupedByInterview.get(item.interviewId) ?? [];
        bucket.push(item.shareId);
        groupedByInterview.set(item.interviewId, bucket);
      }

      const results = await Promise.all(
        Array.from(groupedByInterview.entries()).map(([interviewId, shareIds]) =>
          shareIds.length === 1
            ? revokeInterviewShareClient(interviewId, shareIds[0]!)
            : bulkRevokeInterviewSharesClient(interviewId, shareIds),
        ),
      );
      const totalRevoked = results.reduce((sum, res) => sum + res.revokedCount, 0);
      const revokedIdSet = new Set(pendingRevokeTargets.map((item) => item.shareId));
      setSelectedShareIds((prev) => prev.filter((id) => !revokedIdSet.has(id)));
      setLocalSelectionMode(false);

      if (pendingRevokeTargets.length === 1) {
        toast.success(`Akses ${pendingRevokeTargets[0]!.email} dicabut.`);
      } else {
        toast.success(`${totalRevoked || pendingRevokeTargets.length} akses undangan dicabut.`);
      }
      setPendingRevokeTargets(null);
      router.refresh();
    } catch (error) {
      const msg = error instanceof ApiHttpError ? error.message : 'Gagal mencabut akses undangan.';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setRevoking(false);
    }
  }

  const statusValue = initialFilters.status || ALL_VALUE;
  const interviewValue = initialFilters.interviewId || ALL_VALUE;
  const tenantValue = initialFilters.tenantId || ALL_VALUE;

  const facetGroups = useMemo<FacetGroup[]>(() => {
    const groups: FacetGroup[] = [
      {
        id: 'status',
        label: 'Status Undangan',
        type: 'single',
        value: statusValue,
        options: [
          { value: ALL_VALUE, label: 'Semua Status' },
          ...INTERVIEW_SHARE_STATUSES.map((status) => ({
            value: status,
            label: formatShareStatusLabel(status),
          })),
        ],
        onChange: (next) => pushParams({ status: next === ALL_VALUE ? null : next }),
      },
      {
        id: 'interviewId',
        label: 'Wawancara',
        type: 'single',
        value: interviewValue,
        searchable: interviews.length > 6,
        options: [
          { value: ALL_VALUE, label: 'Semua Wawancara' },
          ...interviews.map((iv) => ({ value: iv.id, label: iv.title })),
        ],
        onChange: (next) => pushParams({ interviewId: next === ALL_VALUE ? null : next }),
      },
    ];

    if (tenants && tenants.length > 0) {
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
        onChange: (next) => pushParams({ tenantId: next }),
      });
    }

    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusValue, interviewValue, tenantValue, interviews, tenants]);

  const activeFacetCount =
    (statusValue !== ALL_VALUE ? 1 : 0) +
    (interviewValue !== ALL_VALUE ? 1 : 0) +
    (tenants && tenants.length > 0 && tenantValue !== ALL_VALUE ? 1 : 0);

  const hasAnyFilter = Boolean(queryText.trim()) || activeFacetCount > 0;
  const hasActivePendingShares = overview.items.some(
    (i) =>
      i.status !== 'revoked' &&
      i.interviewVisibility === 'private' &&
      i.interviewStatus === 'published',
  );
  const resendQuotaExhausted = overview.dailyResendRemaining <= 0 && hasActivePendingShares;
  const currentSearchParams = new URLSearchParams(searchParams?.toString() ?? '');

  return (
    <div className={cn('flex flex-col gap-4', isMobile && 'pb-24')}>
      {actionError ? (
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4" aria-hidden="true" />
          <AlertTitle>Gagal memproses undangan</AlertTitle>
          <AlertDescription className="col-start-2">{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {resendQuotaExhausted ? (
        <Alert>
          <AlertCircleIcon className="size-4" aria-hidden="true" />
          <AlertTitle>Kuota kirim ulang email harian tercapai</AlertTitle>
          <AlertDescription className="col-start-2">
            Batas pengiriman ulang harian sudah terpakai penuh. Anda masih dapat meninjau daftar
            atau mencabut akses penerima.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex items-center gap-2">
        <form onSubmit={handleSearchSubmit} className="relative min-w-0 flex-1 sm:max-w-sm">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari email penerima atau judul wawancara..."
            aria-label="Cari undangan terkirim"
            className="h-10 w-full pr-9 pl-9 max-md:h-11"
          />
          {queryText ? (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                pushParams({ q: null });
              }}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </form>

        <Facet
          groups={facetGroups}
          activeCount={activeFacetCount}
          onReset={handleResetAll}
          title="Filter Undangan"
          description="Saring daftar undangan berdasarkan status atau wawancara."
          triggerLabel="Filter undangan terkirim"
        />
      </div>

      <BulkSelectionTopper
        open={selectionMode}
        summaryLabel={`${activeSelectedIds.length} undangan dipilih`}
        allSelected={allMutableSelected}
        disabled={revoking}
        onToggleSelectAll={toggleSelectAllMutable}
        onCancel={clearSelection}
        ariaLabel="Tindakan pilihan undangan terkirim"
      >
        <Button
          type="button"
          variant="destructive"
          size="default"
          disabled={activeSelectedIds.length === 0 || revoking}
          onClick={() => setPendingRevokeTargets(selectedMutableItems)}
          className="h-10 w-full justify-start max-md:h-11"
        >
          <BanIcon data-icon="inline-start" aria-hidden="true" />
          Cabut Akses ({activeSelectedIds.length})
        </Button>
      </BulkSelectionTopper>

      {isMobile ? (
        <SnackBar visibility="mobile" aria-label="Tindakan undangan terkirim">
          <SnackBarAction
            variant="secondary"
            onClick={() => router.refresh()}
            aria-label="Muat ulang daftar undangan"
          >
            <RefreshCwIcon aria-hidden="true" />
          </SnackBarAction>
          {!selectionMode && mutableItems.length > 0 ? (
            <>
              <SnackBarDivider />
              <SnackBarAction variant="primary" fill onClick={toggleSelectAllMutable}>
                <CheckSquareIcon aria-hidden="true" />
                <span>Pilih Semua</span>
              </SnackBarAction>
            </>
          ) : null}
        </SnackBar>
      ) : null}

      {overview.items.length === 0 ? (
        <TableCard>
          <div className="rounded-xl bg-card ring-1 ring-border/70 shadow-[var(--shadow-clerk-card)]">
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="emblem" />
                <EmptyTitle>
                  {hasAnyFilter ? 'Undangan tidak ditemukan' : 'Belum ada undangan terkirim'}
                </EmptyTitle>
                <EmptyDescription>
                  {hasAnyFilter
                    ? 'Tidak ada undangan terkirim yang sesuai dengan pencarian atau filter aktif.'
                    : 'Undangan email yang Anda kirim untuk wawancara privat akan tercatat di halaman ini.'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasAnyFilter ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetAll}
                    className="max-md:h-11"
                  >
                    Tampilkan Semua
                  </Button>
                ) : (
                  <Link
                    href={PAGE_ROUTES.ADMIN_HOME}
                    className={cn(buttonVariants({ variant: 'outline' }), 'max-md:h-11')}
                  >
                    Buka Daftar Wawancara
                  </Link>
                )}
              </EmptyContent>
            </Empty>
          </div>
        </TableCard>
      ) : (
        <AdminSentInvitationsTable
          overview={overview}
          pathname={pathname}
          currentSearchParams={currentSearchParams}
          showTenantColumn={showTenantColumn}
          resendingShareId={resendingShareId}
          selectionMode={selectionMode}
          selectedIds={activeSelectedSet}
          onEnterSelectionMode={enterSelectionWithId}
          onToggleSelect={toggleSelectId}
          onToggleSelectGroup={toggleSelectGroup}
          onResend={(item) => handleResend(item)}
          onRequestRevoke={(item) => setPendingRevokeTargets([item])}
        />
      )}

      <ConfirmActionDialog
        open={pendingRevokeTargets !== null && pendingRevokeTargets.length > 0}
        onOpenChange={(open) => {
          if (revoking) return;
          if (!open) setPendingRevokeTargets(null);
        }}
        title={
          pendingRevokeTargets?.length === 1
            ? 'Cabut akses undangan?'
            : `Cabut akses ${pendingRevokeTargets?.length ?? 0} undangan?`
        }
        description={
          pendingRevokeTargets?.length === 1
            ? `Penerima ${pendingRevokeTargets[0]!.email} tidak lagi dapat membuka wawancara "${pendingRevokeTargets[0]!.interviewTitle}" menggunakan undangan ini.`
            : `Sebanyak ${pendingRevokeTargets?.length ?? 0} penerima terpilih tidak lagi dapat membuka wawancara terkait menggunakan undangan ini.`
        }
        confirmLabel="Ya, Cabut Akses"
        pendingLabel="Mencabut akses..."
        variant="destructive"
        pending={revoking}
        onConfirm={confirmRevoke}
      />
    </div>
  );
}
