'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ImageIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { downloadSessionsBackupZip } from '@/entities/session';
import type { WorkspaceBasicInfo } from '@/entities/workspace';
import {
  deleteSessionsBatchClient,
  useAdminSessionsQuery,
  useOptionalExportJobs,
  type AdminSessionListResponse,
  type AdminSessionsQueryParams,
} from '@/features/export-responses';
import { ApiHttpError } from '@/shared/api';
import { COMPLETED_SESSION_POSITION, EXPORT_CONFIG } from '@/shared/config';
import { useDebouncedValue, useIsMobile } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { SyncIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { BulkSelectionTopper } from '@/shared/ui/topper';
import { AdminSessionsFilterBar, type InterviewOption } from './AdminSessionsFilterBar';
import { AdminSessionsMobileSnackBar } from './AdminSessionsMobileSnackBar';
import { AdminSessionsTable, type AdminSessionRowItem } from './AdminSessionsTable';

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
  headerActions?: ReactNode | ((ctx: { onSelectAllMobile?: () => void }) => ReactNode);
  mobileSnackBarActions?: (ctx: {
    onSelectAllMobile?: () => void;
    syncing: boolean;
    onSync: () => void;
  }) => ReactNode;
  mobileExportContext?: {
    tenantId?: string;
    interviewId?: string;
    interviewSlug?: string;
  };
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
  headerActions,
  mobileSnackBarActions,
  mobileExportContext,
  emptyMessage,
}: AdminSessionsViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const exportJobs = useOptionalExportJobs();

  const [tenantId, setTenantId] = useState(lockedTenantId ?? initialParams.tenantId ?? 'all');
  const [queryText, setQueryText] = useState(initialParams.query ?? '');
  const [status, setStatus] = useState(initialParams.status ?? '');
  const [interviewId, setInterviewId] = useState(
    lockedInterviewId ?? initialParams.interviewId ?? '',
  );
  const [dateFrom, setDateFrom] = useState(initialParams.dateFrom ?? '');
  const [dateTo, setDateTo] = useState(initialParams.dateTo ?? '');
  const [page, setPage] = useState(initialParams.page ?? 1);

  const [localSelectionMode, setLocalSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTargets, setDeleteTargets] = useState<AdminSessionRowItem[] | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  const { data, isFetching, refetch } = useAdminSessionsQuery(
    currentParams,
    initialParams,
    initialData,
  );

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

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectionMode = localSelectionMode || selectedIds.length > 0;
  const visibleIds = useMemo(() => activeData.items.map((item) => item.id), [activeData.items]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));

  const selectedItems = useMemo(() => {
    const byId = new Map(activeData.items.map((item) => [item.id, item] as const));
    return selectedIds.map(
      (id) =>
        byId.get(id) ?? {
          id,
          interviewTitle: 'Wawancara',
          status: 'completed',
          respondentName: null,
          firstAnswerPreview: null,
          activeAnswerCount: 0,
          ...COMPLETED_SESSION_POSITION,
          startedAt: new Date().toISOString(),
        },
    );
  }, [activeData.items, selectedIds]);

  function handleReset() {
    if (!lockedTenantId && tenants && tenants.length > 0) setTenantId('all');
    setQueryText('');
    setStatus('');
    if (!lockedInterviewId) setInterviewId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  function enterSelectionWithId(sessionId: string) {
    setLocalSelectionMode(true);
    setSelectedIds((prev) => (prev.includes(sessionId) ? prev : [...prev, sessionId]));
  }

  function toggleSelectId(sessionId: string) {
    setSelectedIds((prev) =>
      prev.includes(sessionId) ? prev.filter((id) => id !== sessionId) : [...prev, sessionId],
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
      return;
    }
    setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
  }

  function clearSelection() {
    setLocalSelectionMode(false);
    setSelectedIds([]);
  }

  async function handleConfirmDelete(withBackup: boolean) {
    if (!deleteTargets || deleteTargets.length === 0) return;
    const targetIds = deleteTargets.map((item) => item.id);

    if (withBackup) {
      setBackingUp(true);
      try {
        const prefix =
          deleteTargets.length === 1
            ? `backup-${deleteTargets[0]!.interviewSlug ?? 'sesi'}-${deleteTargets[0]!.id.slice(0, 8)}`
            : `backup-${deleteTargets.length}-sesi-wawancara`;
        const backupRes = await downloadSessionsBackupZip({
          tenantId: effectiveTenantId,
          sessionIds: targetIds,
          filenamePrefix: prefix,
        });
        if (!backupRes.downloaded) {
          toast.info('Sesi belum memiliki jawaban untuk dibackup; melanjutkan penghapusan...');
        }
      } catch (err) {
        setBackingUp(false);
        toast.error(
          err instanceof Error
            ? `Gagal menyiapkan backup: ${err.message}`
            : 'Gagal mengunduh file backup sebelum penghapusan.',
        );
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setDeleting(true);
    try {
      const res = await deleteSessionsBatchClient(targetIds);
      const removedSet = new Set(res.deletedIds.length > 0 ? res.deletedIds : targetIds);
      setSelectedIds((prev) => prev.filter((id) => !removedSet.has(id)));
      if (selectedIds.every((id) => removedSet.has(id))) {
        setLocalSelectionMode(false);
      }
      setDeleteTargets(null);
      toast.success(
        res.deletedCount <= 1
          ? 'Sesi jawaban, rekaman audio, dan foto selfie berhasil dihapus permanen.'
          : `${res.deletedCount} sesi jawaban, rekaman audio, dan foto selfie berhasil dihapus permanen.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['admin-sessions'] });
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof ApiHttpError ? err.message : 'Gagal menghapus sesi jawaban secara permanen.',
      );
    } finally {
      setDeleting(false);
    }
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

  function handleDownloadSelectedSelfies() {
    if (!exportJobs || selectedIds.length === 0) return;
    const prefix =
      selectedIds.length === 1
        ? `${EXPORT_CONFIG.SELFIE_ZIP_FILENAME_PREFIX}-${selectedIds[0]!.slice(0, 8)}`
        : `${EXPORT_CONFIG.SELFIE_ZIP_FILENAME_PREFIX}-${selectedIds.length}-sesi`;
    exportJobs.startExportJob({
      format: 'selfies_zip',
      title:
        selectedIds.length === 1
          ? 'Foto Selfie 1 Sesi'
          : `Foto Selfie (${selectedIds.length} Sesi)`,
      tenantId: effectiveTenantId,
      sessionIds: selectedIds,
      filenamePrefix: prefix,
    });
  }

  const singleTarget = deleteTargets?.length === 1 ? deleteTargets[0] : null;
  const singleTargetName =
    singleTarget?.respondentName?.trim() ||
    singleTarget?.firstAnswerPreview?.trim() ||
    singleTarget?.interviewTitle ||
    'sesi ini';

  const handleEnterSelectAll = () => {
    setLocalSelectionMode(true);
    if (visibleIds.length > 0) {
      setSelectedIds(visibleIds);
    }
  };

  const handleSelectAllActionHeader = () => {
    if (selectionMode) {
      toggleSelectAllVisible();
      return;
    }
    handleEnterSelectAll();
  };

  const onSelectAllMobile =
    !selectionMode && activeData.items.length > 0 ? handleEnterSelectAll : undefined;
  const resolvedHeaderActions =
    typeof headerActions === 'function' ? headerActions({ onSelectAllMobile }) : headerActions;

  return (
    <div className={cn('flex flex-col gap-5', isMobile && 'pb-24')}>
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[140px] flex-1 items-center gap-2">
            {filterBar}
          </div>

          {!isMobile ? (
            <div className="flex shrink-0 items-center gap-2">
              <SyncIconButton syncing={isFetching} onSync={() => void refetch()} />
              {resolvedHeaderActions}
            </div>
          ) : null}
        </div>
      </div>

      <BulkSelectionTopper
        open={selectionMode && activeData.items.length > 0}
        summaryLabel={`${selectedIds.length} sesi dipilih`}
        allSelected={allVisibleSelected}
        disabled={deleting || backingUp}
        onToggleSelectAll={toggleSelectAllVisible}
        onCancel={clearSelection}
        ariaLabel="Tindakan pilihan sesi jawaban"
      >
        {exportJobs ? (
          <Button
            type="button"
            variant="outline"
            size="default"
            disabled={selectedIds.length === 0 || deleting || backingUp}
            onClick={handleDownloadSelectedSelfies}
            className="h-10 w-full justify-start max-md:h-11"
          >
            <ImageIcon data-icon="inline-start" aria-hidden="true" />
            Unduh Foto ({selectedIds.length})
          </Button>
        ) : null}
        <Button
          type="button"
          variant="destructive"
          size="default"
          disabled={selectedIds.length === 0 || deleting || backingUp}
          onClick={() => setDeleteTargets(selectedItems)}
          className="h-10 w-full justify-start max-md:h-11"
        >
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          Hapus ({selectedIds.length})
        </Button>
      </BulkSelectionTopper>

      {isMobile ? (
        <AdminSessionsMobileSnackBar
          selectionMode={selectionMode}
          hasItems={activeData.items.length > 0}
          syncing={isFetching}
          onSync={() => void refetch()}
          onSelectAll={handleEnterSelectAll}
          mobileExportContext={
            mobileExportContext
              ? {
                  ...mobileExportContext,
                  status: status || undefined,
                  query: debouncedQuery.trim() || undefined,
                }
              : undefined
          }
          customActions={mobileSnackBarActions}
        />
      ) : null}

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
        emptyMessage={emptyMessage}
        selectionMode={selectionMode}
        selectedIds={selectedSet}
        allVisibleSelected={allVisibleSelected}
        onEnterSelectionMode={enterSelectionWithId}
        onToggleSelect={toggleSelectId}
        onToggleSelectAllVisible={toggleSelectAllVisible}
        onSelectAllActionHeader={handleSelectAllActionHeader}
        onRequestDeleteSession={(session) => setDeleteTargets([session])}
        onPageChange={setPage}
        onResetFilters={handleReset}
      />

      <ConfirmActionDialog
        open={deleteTargets !== null && deleteTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setDeleteTargets(null);
        }}
        title={
          deleteTargets?.length === 1
            ? `Hapus permanen sesi "${singleTargetName}"?`
            : `Hapus permanen ${deleteTargets?.length ?? 0} sesi jawaban?`
        }
        description={
          deleteTargets?.length === 1
            ? 'Semua data narasumber, transkrip, rekaman suara, dan foto selfie pada sesi ini akan dihapus permanen (bukan soft delete). Anda dapat mengunduh backup lengkap (.zip) terlebih dahulu sebelum dihapus.'
            : `Sebanyak ${deleteTargets?.length ?? 0} sesi terpilih beserta seluruh jawaban, rekaman suara, dan foto selfie akan dihapus permanen (bukan soft delete). Anda dapat mengunduh backup lengkap (.zip) terlebih dahulu sebelum dihapus.`
        }
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        variant="destructive"
        pending={deleting}
        backupAction={{
          label: 'Backup & Hapus',
          pendingLabel: 'Membackup...',
          pending: backingUp,
          onConfirmWithBackup: () => handleConfirmDelete(true),
        }}
        onConfirm={() => handleConfirmDelete(false)}
      />
    </div>
  );
}
