'use client';

import { useState, type ChangeEvent } from 'react';
import { DownloadIcon, FileArchiveIcon, FileSpreadsheetIcon } from 'lucide-react';
import { toast } from 'sonner';
import { mergeArchiveZips, type MergeArchiveResult } from '@/entities/session';
import { EXPORT_CONFIG } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';

interface ArchiveMergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function triggerBlobDownload(data: BlobPart, mimeType: string, filename: string) {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ArchiveMergeDialog({ open, onOpenChange }: ArchiveMergeDialogProps) {
  const [merging, setMerging] = useState(false);
  const [result, setResult] = useState<MergeArchiveResult | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (merging) return;
    if (!nextOpen) {
      setResult(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleFileSelection(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setMerging(true);
    setResult(null);
    try {
      const inputs = await Promise.all(
        Array.from(fileList).map(async (file) => ({
          filename: file.name,
          bytes: new Uint8Array(await file.arrayBuffer()),
        })),
      );
      const merged = await mergeArchiveZips(inputs);
      setResult(merged);
      toast.success('File ZIP berhasil digabungkan.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menggabungkan file ZIP.');
    } finally {
      setMerging(false);
      e.target.value = '';
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Gabungkan ZIP Bagian</DialogTitle>
          <DialogDescription>
            Pilih beberapa file ZIP hasil backup (misalnya <code>part-01</code>,{' '}
            <code>part-02</code>, dst.) untuk disatukan di browser menjadi 1 Excel, 1 JSON, serta
            folder audio dan selfie tanpa bentrok.
          </DialogDescription>
        </DialogHeader>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center transition-colors hover:border-foreground/30 hover:bg-muted/40">
          {merging ? (
            <Spinner className="size-6" />
          ) : (
            <FileArchiveIcon className="size-6 text-muted-foreground" aria-hidden="true" />
          )}
          <span className="text-sm font-medium">
            {merging ? 'Menggabungkan arsip…' : 'Pilih 1 atau lebih file .zip bagian'}
          </span>
          <span className="text-xs text-muted-foreground">
            Diproses langsung di browser Anda, tidak diunggah ke server.
          </span>
          <input
            type="file"
            multiple
            accept=".zip,application/zip"
            disabled={merging}
            onChange={(e) => void handleFileSelection(e)}
            className="sr-only"
          />
        </label>

        {result ? (
          <div className="space-y-3 rounded-lg border border-border bg-card p-3.5 text-sm">
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Sesi</p>
                <p className="font-mono font-semibold">{result.report.totalSessions}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Jawaban</p>
                <p className="font-mono font-semibold">{result.report.totalAnswers}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">File Audio</p>
                <p className="font-mono font-semibold">{result.report.totalAudioFiles}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">File Selfie</p>
                <p className="font-mono font-semibold">{result.report.totalSelfieFiles}</p>
              </div>
            </div>

            {result.report.warnings.length > 0 ? (
              <Alert>
                <AlertDescription className="space-y-1 text-xs">
                  {result.report.warnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  triggerBlobDownload(
                    new Uint8Array(result.masterZipBytes),
                    'application/zip',
                    'master-archive-merged.zip',
                  )
                }
              >
                <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                Download Master ZIP ({formatBytes(result.masterZipBytes.byteLength)})
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  triggerBlobDownload(
                    result.xlsxBytes,
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    EXPORT_CONFIG.XLSX_FILENAME,
                  )
                }
              >
                <FileSpreadsheetIcon data-icon="inline-start" aria-hidden="true" />
                Excel Saja
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  triggerBlobDownload(
                    result.jsonString,
                    'application/json',
                    EXPORT_CONFIG.JSON_FILENAME,
                  )
                }
              >
                JSON Saja
              </Button>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={merging}
            onClick={() => handleOpenChange(false)}
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
