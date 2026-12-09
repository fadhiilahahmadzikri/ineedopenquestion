'use client';

import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { DialogFooter } from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import {
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { DbPkRecord, DbRowRecord, DbTableRowsResponse } from '../api/contracts';

export function buildDbRowPkKey(primaryKeys: string[], row: DbRowRecord): string {
  return JSON.stringify(primaryKeys.map((pk) => row[pk] ?? null));
}

export function extractDbPkFromRow(primaryKeys: string[], row: DbRowRecord): DbPkRecord | null {
  if (primaryKeys.length === 0) return null;
  const pk: DbPkRecord = {};
  for (const col of primaryKeys) {
    const val = row[col];
    if (typeof val === 'string' || typeof val === 'number') {
      pk[col] = val;
    } else {
      return null;
    }
  }
  return pk;
}

function formatCellPreview(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '[Object]';
    }
  }
  return String(value);
}

interface DatabaseTableGridSectionProps {
  selectedTable: string;
  loadingRows: boolean;
  error: string | null;
  rowsData: DbTableRowsResponse | null;
  primaryKeys: string[];
  canMutateRows: boolean;
  selectedKeySet: ReadonlySet<string>;
  allVisibleSelected: boolean;
  page: number;
  onToggleAll: (checked: boolean) => void;
  onToggleRow: (row: DbRowRecord, checked: boolean) => void;
  onEditRow: (row: DbRowRecord) => void;
  onDeleteRow: (pk: DbPkRecord) => void;
  onPageChange: (nextPage: number) => void;
  onClose: () => void;
}

export function DatabaseTableGridSection({
  selectedTable,
  loadingRows,
  error,
  rowsData,
  primaryKeys,
  canMutateRows,
  selectedKeySet,
  allVisibleSelected,
  page,
  onToggleAll,
  onToggleRow,
  onEditRow,
  onDeleteRow,
  onPageChange,
  onClose,
}: DatabaseTableGridSectionProps) {
  const rows = rowsData?.rows ?? [];

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        {loadingRows ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Spinner />
            Memuat data tabel {selectedTable}...
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        ) : !rowsData || rows.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Tabel <span className="font-mono font-medium text-foreground">{selectedTable}</span>{' '}
            tidak memiliki baris yang cocok.
          </div>
        ) : (
          <TableCard>
            <Table>
              <TableHeader>
              <TableRow>
                {canMutateRows ? (
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={(checked) => onToggleAll(Boolean(checked))}
                      aria-label="Pilih semua baris di halaman ini"
                    />
                  </TableHead>
                ) : null}
                <TableHead className="w-24">Aksi</TableHead>
                {rowsData.table.columns.map((col) => (
                  <TableHead key={col.name} className="font-mono text-xs">
                    {col.name}
                    {col.isPrimaryKey ? ' *' : ''}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, idx) => {
                const rowKey =
                  primaryKeys.length > 0 ? buildDbRowPkKey(primaryKeys, row) : `row-${idx}`;
                const checked = canMutateRows && selectedKeySet.has(rowKey);
                const rowPk = extractDbPkFromRow(primaryKeys, row);

                return (
                  <TableRow key={rowKey} data-state={checked ? 'selected' : undefined}>
                    {canMutateRows ? (
                      <TableCell>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) => onToggleRow(row, Boolean(next))}
                          aria-label={`Pilih baris ${rowKey}`}
                        />
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="max-md:size-10 md:size-8"
                          disabled={!canMutateRows || !rowPk}
                          aria-label={`Edit baris ${rowKey}`}
                          onClick={() => onEditRow(row)}
                        >
                          <PencilIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive max-md:size-10 md:size-8"
                          disabled={!canMutateRows || !rowPk}
                          aria-label={`Hapus baris ${rowKey}`}
                          onClick={() => rowPk && onDeleteRow(rowPk)}
                        >
                          <Trash2Icon className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                    {rowsData.table.columns.map((col) => {
                      const val = row[col.name];
                      const preview = formatCellPreview(val);
                      return (
                        <TableCell
                          key={col.name}
                          className="max-w-[240px] truncate font-mono text-xs"
                          title={preview}
                        >
                          {val === null || val === undefined ? (
                            <span className="italic text-muted-foreground">NULL</span>
                          ) : (
                            preview
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
            </Table>
          </TableCard>
        )}
      </div>

      <DialogFooter flush className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {rowsData ? (
            <span>
              Halaman {rowsData.page} dari {rowsData.totalPages} · Total {rowsData.totalCount} baris
            </span>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!rowsData || page <= 1 || loadingRows}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!rowsData || page >= rowsData.totalPages || loadingRows}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <Button type="button" variant="outline" onClick={onClose}>
          Tutup
        </Button>
      </DialogFooter>
    </>
  );
}
