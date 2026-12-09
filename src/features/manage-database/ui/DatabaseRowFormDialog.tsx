'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';
import { Textarea } from '@/shared/ui/textarea';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import type { DbColumnMeta, DbPkRecord, DbRowRecord, DbTableMeta } from '../api/contracts';
import { insertDatabaseRowClient, updateDatabaseRowClient } from '../api/database-admin.client';

interface DatabaseRowFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  table: DbTableMeta;
  initialRow?: DbRowRecord | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}

function formatInitialInputValue(col: DbColumnMeta, raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (col.udtName === 'jsonb' || col.udtName === '_uuid') {
    if (typeof raw === 'string') return raw;
    try {
      return JSON.stringify(raw, null, 2);
    } catch {
      return String(raw);
    }
  }
  return String(raw);
}

function extractPkRecord(table: DbTableMeta, row: DbRowRecord): DbPkRecord {
  const pk: DbPkRecord = {};
  for (const col of table.primaryKeys) {
    const val = row[col];
    if (typeof val === 'string' || typeof val === 'number') {
      pk[col] = val;
    }
  }
  return pk;
}

function buildInitialRowState(
  editableColumns: readonly DbColumnMeta[],
  mode: 'create' | 'edit',
  initialRow: DbRowRecord | null | undefined,
): { values: Record<string, string>; flags: Record<string, boolean> } {
  const values: Record<string, string> = {};
  const flags: Record<string, boolean> = {};
  for (const col of editableColumns) {
    if (mode === 'edit' && initialRow) {
      values[col.name] = formatInitialInputValue(col, initialRow[col.name]);
      flags[col.name] = initialRow[col.name] === null || initialRow[col.name] === undefined;
    } else {
      flags[col.name] = col.hasDefault || col.isNullable;
      if (col.udtName === 'bool' && !col.isNullable && !col.hasDefault) {
        values[col.name] = 'false';
      } else if (col.enumValues && col.enumValues.length > 0 && !col.isNullable && !col.hasDefault) {
        values[col.name] = col.enumValues[0]!;
      } else {
        values[col.name] = '';
      }
    }
  }
  return { values, flags };
}

export function DatabaseRowFormDialog({
  open,
  mode,
  table,
  initialRow,
  onOpenChange,
  onSuccess,
}: DatabaseRowFormDialogProps) {
  const editableColumns = table.columns.filter((c) => !c.isIdentity && !c.isGenerated);

  const [baseline] = useState(() => buildInitialRowState(editableColumns, mode, initialRow));
  const [values, setValues] = useState<Record<string, string>>(() => baseline.values);
  const [nullOrDefaultFlags, setNullOrDefaultFlags] = useState<Record<string, boolean>>(
    () => baseline.flags,
  );

  let unsavedCount = 0;
  for (const col of editableColumns) {
    if (mode === 'edit' && col.isPrimaryKey) continue;
    if (
      values[col.name] !== baseline.values[col.name] ||
      Boolean(nullOrDefaultFlags[col.name]) !== Boolean(baseline.flags[col.name])
    ) {
      unsavedCount += 1;
    }
  }

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function parseFieldValue(col: DbColumnMeta, raw: string): unknown {
    if (col.udtName === 'jsonb' || col.udtName === '_uuid') {
      return JSON.parse(raw || (col.udtName === '_uuid' ? '[]' : '{}'));
    }
    if (col.udtName === 'bool') {
      return raw === 'true';
    }
    if (col.udtName === 'int2' || col.udtName === 'int4') {
      return Number.parseInt(raw, 10);
    }
    if (col.udtName === 'float4' || col.udtName === 'float8') {
      return Number.parseFloat(raw);
    }
    return raw;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payloadValues: Record<string, unknown> = {};
    try {
      for (const col of editableColumns) {
        if (mode === 'edit' && col.isPrimaryKey) continue;
        const isUnset = Boolean(nullOrDefaultFlags[col.name]);
        if (isUnset) {
          if (mode === 'create' && col.hasDefault) {
            continue;
          }
          if (col.isNullable) {
            payloadValues[col.name] = null;
            continue;
          }
        }
        payloadValues[col.name] = parseFieldValue(col, values[col.name] ?? '');
      }
    } catch {
      setError('Salah satu kolom JSON atau UUID array memiliki format sintaks yang tidak valid.');
      setSubmitting(false);
      return;
    }

    try {
      if (mode === 'create') {
        await insertDatabaseRowClient({ table: table.name, values: payloadValues });
        toast.success(`Baris baru berhasil ditambahkan ke "${table.name}".`);
      } else if (initialRow) {
        const pk = extractPkRecord(table, initialRow);
        await updateDatabaseRowClient({ table: table.name, primaryKey: pk, values: payloadValues });
        toast.success(`Baris pada "${table.name}" berhasil diperbarui.`);
      }
      onOpenChange(false);
      await onSuccess();
    } catch (err) {
      setError(
        err instanceof ApiHttpError ? err.message : `Gagal menyimpan data pada tabel "${table.name}".`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent flush className="max-h-[88vh] sm:max-w-xl">
        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-12">
            <DialogTitle className="text-base">
              {mode === 'create' ? `Tambah Baris: ${table.name}` : `Edit Baris: ${table.name}`}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {mode === 'create'
                ? 'Isi kolom yang diperlukan atau biarkan opsi Default/NULL aktif untuk kolom opsional.'
                : 'Ubah nilai kolom sesuai tipe PostgreSQL. Kolom Primary Key dipertahankan sebagai target.'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {error ? (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            ) : null}

            {editableColumns.map((col) => {
              const isLockedPk = mode === 'edit' && col.isPrimaryKey;
              const isFlaggedUnset = Boolean(nullOrDefaultFlags[col.name]);
              const canUnset = !isLockedPk && (col.isNullable || (mode === 'create' && col.hasDefault));
              const fieldId = `db-field-${table.name}-${col.name}`;

              return (
                <div key={col.name} className="space-y-1.5 rounded-lg border border-border/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Label htmlFor={fieldId} className="font-mono text-xs font-semibold">
                        {col.name}
                      </Label>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {col.udtName}
                      </Badge>
                      {col.isPrimaryKey ? (
                        <Badge className="text-[10px]">PK</Badge>
                      ) : null}
                      {!col.isNullable && !col.hasDefault ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Wajib
                        </Badge>
                      ) : null}
                    </div>

                    {canUnset ? (
                      <Label
                        htmlFor={`${fieldId}-null`}
                        className="flex cursor-pointer items-center gap-1.5 text-[11px] font-normal text-muted-foreground"
                      >
                        <Checkbox
                          id={`${fieldId}-null`}
                          checked={isFlaggedUnset}
                          onCheckedChange={(checked) =>
                            setNullOrDefaultFlags((prev) => ({ ...prev, [col.name]: Boolean(checked) }))
                          }
                        />
                        {mode === 'create' && col.hasDefault ? 'Default DB' : 'NULL'}
                      </Label>
                    ) : null}
                  </div>

                  {col.enumValues && col.enumValues.length > 0 ? (
                    <Select
                      value={values[col.name] || col.enumValues[0]}
                      disabled={isLockedPk || isFlaggedUnset}
                      onValueChange={(nextVal) => {
                        if (nextVal !== null) {
                          setValues((prev) => ({ ...prev, [col.name]: nextVal }));
                        }
                      }}
                    >
                      <SelectTrigger id={fieldId} className="w-full font-mono text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {col.enumValues.map((ev) => (
                          <SelectItem key={ev} value={ev} className="font-mono text-xs">
                            {ev}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : col.udtName === 'bool' ? (
                    <Select
                      value={values[col.name] === 'true' ? 'true' : 'false'}
                      disabled={isLockedPk || isFlaggedUnset}
                      onValueChange={(nextVal) => {
                        if (nextVal !== null) {
                          setValues((prev) => ({ ...prev, [col.name]: nextVal }));
                        }
                      }}
                    >
                      <SelectTrigger id={fieldId} className="w-full font-mono text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="true" className="font-mono text-xs">
                          true
                        </SelectItem>
                        <SelectItem value="false" className="font-mono text-xs">
                          false
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : col.udtName === 'jsonb' || col.udtName === '_uuid' ? (
                    <Textarea
                      id={fieldId}
                      rows={4}
                      disabled={isLockedPk || isFlaggedUnset}
                      value={isFlaggedUnset ? '' : (values[col.name] ?? '')}
                      onChange={(e) => setValues((prev) => ({ ...prev, [col.name]: e.target.value }))}
                      placeholder={
                        isFlaggedUnset
                          ? mode === 'create' && col.hasDefault
                            ? `Default: ${col.defaultExpr ?? 'otomatis'}`
                            : 'NULL'
                          : col.udtName === '_uuid'
                            ? '["uuid-1"]'
                            : '{}'
                      }
                      className="font-mono text-xs"
                    />
                  ) : (
                    <Input
                      id={fieldId}
                      disabled={isLockedPk || isFlaggedUnset}
                      value={isFlaggedUnset ? '' : (values[col.name] ?? '')}
                      onChange={(e) => setValues((prev) => ({ ...prev, [col.name]: e.target.value }))}
                      placeholder={
                        isFlaggedUnset
                          ? mode === 'create' && col.hasDefault
                            ? `Default: ${col.defaultExpr ?? 'otomatis'}`
                            : 'NULL'
                          : `Isi ${col.name}`
                      }
                      className="font-mono text-xs"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <DialogFooter className="items-center">
            <UnsavedChangesIndicator count={unsavedCount} className="sm:mr-auto" />
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Spinner data-icon="inline-start" /> : null}
              {mode === 'create' ? 'Simpan Baris Baru' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
