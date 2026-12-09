'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SupabaseDatabaseQuotaStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { formatBytes, triggerJsonDownload } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Progress } from '@/shared/ui/progress';
import { Spinner } from '@/shared/ui/spinner';
import type {
  DbPkRecord,
  DbRowRecord,
  DbTableRowsResponse,
  DbTableSummary,
} from '../api/contracts';
import {
  bulkDeleteDatabaseRowsClient,
  fetchDatabaseTableRowsClient,
  fetchDatabaseTablesClient,
} from '../api/database-admin.client';
import { DatabaseRowFormDialog } from './DatabaseRowFormDialog';
import {
  buildDbRowPkKey,
  DatabaseTableGridSection,
  extractDbPkFromRow,
} from './DatabaseTableGridSection';

interface DatabaseInspectorDialogProps {
  open: boolean;
  dbStats: SupabaseDatabaseQuotaStats;
  onOpenChange: (open: boolean) => void;
  onMutated?: () => void | Promise<void>;
}

export function DatabaseInspectorDialog({
  open,
  dbStats,
  onOpenChange,
  onMutated,
}: DatabaseInspectorDialogProps) {
  const [tables, setTables] = useState<DbTableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const selectedTableRef = useRef(selectedTable);
  useEffect(() => {
    selectedTableRef.current = selectedTable;
  }, [selectedTable]);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [rowsData, setRowsData] = useState<DbTableRowsResponse | null>(null);
  const [refreshingRows, setRefreshingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    row: DbRowRecord | null;
  }>({ open: false, mode: 'create', row: null });

  const [deleteTargets, setDeleteTargets] = useState<DbPkRecord[] | null>(null);
  const [deleteRelatedStorage, setDeleteRelatedStorage] = useState(true);
  const [backingUp, setBackingUp] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async (tableName: string, targetPage: number, query: string) => {
    setRefreshingRows(true);
    setError(null);
    try {
      const res = await fetchDatabaseTableRowsClient({
        table: tableName,
        page: targetPage,
        pageSize: 25,
        query: query || undefined,
      });
      setRowsData(res);
      setSelectedRowKeys([]);
    } catch (err) {
      setError(
        err instanceof ApiHttpError ? err.message : `Gagal memuat isi tabel "${tableName}".`,
      );
    } finally {
      setRefreshingRows(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void fetchDatabaseTablesClient()
      .then(async (res) => {
        if (cancelled) return;
        setTables(res.tables);
        const current = selectedTableRef.current;
        const nextTable =
          current && res.tables.some((t) => t.name === current)
            ? current
            : (res.tables[0]?.name ?? '');
        setSelectedTable(nextTable);
        if (nextTable) {
          const rowsRes = await fetchDatabaseTableRowsClient({
            table: nextTable,
            page: 1,
            pageSize: 25,
          });
          if (!cancelled) {
            setRowsData(rowsRes);
            setSelectedRowKeys([]);
            setError(null);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiHttpError ? err.message : 'Gagal memuat daftar tabel PostgreSQL.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedRowKeys([]);
      setDeleteTargets(null);
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  const loadingTables = open && tables.length === 0 && !error;
  const loadingRows = refreshingRows || Boolean(open && selectedTable && rowsData?.table.name !== selectedTable && !error);
  const activeMeta = rowsData?.table ?? null;
  const rows = useMemo(() => rowsData?.rows ?? [], [rowsData]);
  const primaryKeys = useMemo(() => activeMeta?.primaryKeys ?? [], [activeMeta]);
  const canMutateRows = Boolean(activeMeta && !activeMeta.readOnly && primaryKeys.length > 0);

  const selectedKeySet = useMemo(() => new Set(selectedRowKeys), [selectedRowKeys]);
  const selectedPks = useMemo(() => {
    if (!activeMeta) return [];
    return rows
      .filter((row) => selectedKeySet.has(buildDbRowPkKey(primaryKeys, row)))
      .map((row) => extractDbPkFromRow(primaryKeys, row))
      .filter((pk): pk is DbPkRecord => pk !== null);
  }, [activeMeta, primaryKeys, rows, selectedKeySet]);

  const allVisibleSelected =
    rows.length > 0 &&
    canMutateRows &&
    rows.every((row) => selectedKeySet.has(buildDbRowPkKey(primaryKeys, row)));

  function toggleRow(row: DbRowRecord, checked: boolean) {
    const key = buildDbRowPkKey(primaryKeys, row);
    setSelectedRowKeys((prev) =>
      checked ? [...new Set([...prev, key])] : prev.filter((k) => k !== key),
    );
  }

  function toggleAllVisible(checked: boolean) {
    const visibleKeys = rows.map((row) => buildDbRowPkKey(primaryKeys, row));
    if (checked) {
      setSelectedRowKeys((prev) => [...new Set([...prev, ...visibleKeys])]);
    } else {
      const visibleSet = new Set(visibleKeys);
      setSelectedRowKeys((prev) => prev.filter((k) => !visibleSet.has(k)));
    }
  }

  async function handleConfirmDelete(withBackup = false) {
    if (!activeMeta || !deleteTargets || deleteTargets.length === 0) return;

    if (withBackup) {
      setBackingUp(true);
      try {
        const targetKeySet = new Set(
          deleteTargets.map((pk) => buildDbRowPkKey(primaryKeys, pk as DbRowRecord)),
        );
        const matchedRows = rows.filter((row) =>
          targetKeySet.has(buildDbRowPkKey(primaryKeys, row)),
        );
        triggerJsonDownload(
          {
            table: activeMeta.name,
            exportedAt: new Date().toISOString(),
            rowCount: matchedRows.length > 0 ? matchedRows.length : deleteTargets.length,
            rows: matchedRows.length > 0 ? matchedRows : deleteTargets,
          },
          `backup-${activeMeta.name}-${deleteTargets.length}-rows.json`,
        );
      } catch (err) {
        setBackingUp(false);
        toast.error(err instanceof Error ? err.message : 'Gagal membuat backup baris database.');
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setDeleting(true);
    try {
      const res = await bulkDeleteDatabaseRowsClient({
        table: activeMeta.name,
        primaryKeys: deleteTargets,
        deleteRelatedStorage: activeMeta.supportsStorageCleanup ? deleteRelatedStorage : false,
      });
      toast.success(
        res.deletedStorageFiles > 0
          ? `${res.deletedCount} baris di "${res.table}" dan ${res.deletedStorageFiles} file storage terkait dihapus permanen.`
          : `${res.deletedCount} baris di "${res.table}" berhasil dihapus permanen.`,
      );
      setDeleteTargets(null);
      await loadRows(activeMeta.name, page, appliedQuery);
      await onMutated?.();
    } catch (err) {
      toast.error(err instanceof ApiHttpError ? err.message : 'Gagal menghapus baris database.');
    } finally {
      setDeleting(false);
    }
  }

  const dbPct = Math.min(100, Math.round((dbStats.databaseBytes / dbStats.quotaBytes) * 1000) / 10);

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent flush className="max-h-[90vh] sm:max-w-5xl">
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-12">
            <DialogTitle className="text-base">Inspeksi &amp; CRUD Database PostgreSQL</DialogTitle>
            <DialogDescription>
              {formatBytes(dbStats.databaseBytes)} terpakai dari {formatBytes(dbStats.quotaBytes)} (
              {dbPct}%) · Data Aplikasi {formatBytes(dbStats.publicSchemaBytes)} · Sistem DB{' '}
              {formatBytes(dbStats.systemOverheadBytes)} · Aktif dilindungi{' '}
              {dbStats.activeLiveSessionsCount} sesi
            </DialogDescription>
            <Progress value={dbPct} className="mt-2" aria-label={`Penggunaan DB ${dbPct}%`} />
          </DialogHeader>

          <div className="border-b border-border/60 bg-muted/15 px-5 py-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {loadingTables ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Spinner className="size-3.5" />
                  Memuat daftar tabel...
                </span>
              ) : (
                tables.map((t) => {
                  const isActive = t.name === selectedTable;
                  return (
                    <Button
                      key={t.name}
                      type="button"
                      size="sm"
                      variant={isActive ? 'default' : 'outline'}
                      className="h-8 shrink-0 gap-1.5 font-mono text-xs"
                      onClick={() => {
                        setSelectedTable(t.name);
                        setPage(1);
                        setSearchInput('');
                        setAppliedQuery('');
                        void loadRows(t.name, 1, '');
                      }}
                    >
                      <span>{t.name}</span>
                      <span className="opacity-70">{formatBytes(t.totalBytes)}</span>
                      {t.readOnly ? (
                        <Badge variant="secondary" className="ml-0.5 text-[10px]">
                          RO
                        </Badge>
                      ) : null}
                    </Button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/60 px-5 py-3">
            <form
              className="flex min-w-[220px] flex-1 items-center gap-2 sm:max-w-sm"
              onSubmit={(e) => {
                e.preventDefault();
                if (!selectedTable) return;
                setPage(1);
                setAppliedQuery(searchInput.trim());
                void loadRows(selectedTable, 1, searchInput.trim());
              }}
            >
              <div className="relative flex-1">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nilai baris lalu tekan Enter..."
                  aria-label="Cari di kolom tabel"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="min-h-11 sm:min-h-8">
                Cari
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {activeMeta?.readOnly ? (
                <Badge variant="outline" className="text-xs">
                  Tabel Read-Only
                </Badge>
              ) : null}

              <Button
                type="button"
                size="sm"
                className="min-h-11 sm:min-h-8"
                disabled={!activeMeta || activeMeta.readOnly}
                onClick={() => setFormState({ open: true, mode: 'create', row: null })}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Tambah Baris
              </Button>

              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="min-h-11 sm:min-h-8"
                disabled={!canMutateRows || selectedPks.length === 0}
                onClick={() => setDeleteTargets(selectedPks)}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                Hapus Terpilih ({selectedPks.length})
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="max-md:size-11 md:size-8"
                loading={loadingRows}
                disabled={!selectedTable}
                aria-label="Muat ulang isi tabel"
                onClick={() => selectedTable && void loadRows(selectedTable, page, appliedQuery)}
              >
                <RefreshCwIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <DatabaseTableGridSection
            selectedTable={selectedTable}
            loadingRows={loadingRows}
            error={error}
            rowsData={rowsData}
            primaryKeys={primaryKeys}
            canMutateRows={canMutateRows}
            selectedKeySet={selectedKeySet}
            allVisibleSelected={allVisibleSelected}
            onToggleAll={toggleAllVisible}
            onToggleRow={toggleRow}
            onEditRow={(row) => setFormState({ open: true, mode: 'edit', row })}
            onDeleteRow={(pk) => setDeleteTargets([pk])}
          />

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {rowsData ? (
                <span>
                  Halaman {rowsData.page} dari {rowsData.totalPages} · Total {rowsData.totalCount}{' '}
                  baris
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!rowsData || page <= 1 || loadingRows}
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  setPage(next);
                  void loadRows(selectedTable, next, appliedQuery);
                }}
              >
                <ChevronLeftIcon className="size-4" aria-hidden="true" />
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!rowsData || page >= rowsData.totalPages || loadingRows}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  void loadRows(selectedTable, next, appliedQuery);
                }}
              >
                Berikutnya
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>

            <Button type="button" variant="outline" onClick={() => handleDialogOpenChange(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {activeMeta && formState.open ? (
        <DatabaseRowFormDialog
          key={`${activeMeta.name}:${formState.mode}:${formState.row ? buildDbRowPkKey(primaryKeys, formState.row) : 'new'}`}
          open={formState.open}
          mode={formState.mode}
          table={activeMeta}
          initialRow={formState.row}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setFormState((prev) => ({ ...prev, open: false }));
          }}
          onSuccess={async () => {
            await loadRows(activeMeta.name, page, appliedQuery);
            await onMutated?.();
          }}
        />
      ) : null}

      <ConfirmActionDialog
        open={deleteTargets !== null && deleteTargets.length > 0}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTargets(null);
        }}
        title={`Hapus permanen ${deleteTargets?.length ?? 0} baris dari "${activeMeta?.name}"?`}
        description={`Sebanyak ${deleteTargets?.length ?? 0} baris terpilih pada tabel ${activeMeta?.name ?? ''} akan dihapus permanen dari PostgreSQL.`}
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
      >
        {(activeMeta && activeMeta.cascadeChildren.length > 0) || activeMeta?.supportsStorageCleanup ? (
          <div className="space-y-2.5 text-xs">
            {activeMeta && activeMeta.cascadeChildren.length > 0 ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 font-medium text-foreground">
                Perhatian ON DELETE CASCADE: baris terkait pada tabel{' '}
                <code>{activeMeta.cascadeChildren.join(', ')}</code> juga akan ikut terhapus secara
                otomatis.
              </p>
            ) : null}
            {activeMeta?.supportsStorageCleanup ? (
              <Label
                htmlFor="db-delete-storage-cleanup"
                className="flex cursor-pointer items-start gap-2 rounded-md border border-border/60 bg-muted/30 p-2.5 font-normal leading-snug text-foreground"
              >
                <Checkbox
                  id="db-delete-storage-cleanup"
                  checked={deleteRelatedStorage}
                  onCheckedChange={(checked) => setDeleteRelatedStorage(Boolean(checked))}
                />
                <span>
                  Ikut hapus file audio dan selfie terkait di Cloudflare R2 / Supabase Storage agar
                  tidak menjadi file yatim.
                </span>
              </Label>
            ) : null}
          </div>
        ) : null}
      </ConfirmActionDialog>
    </>
  );
}
