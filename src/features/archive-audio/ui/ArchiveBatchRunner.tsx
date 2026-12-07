'use client';

import { useRef, useState } from 'react';
import { ArchiveIcon, PlayIcon, SquareIcon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';
import {
  ARCHIVE_PLATFORM_LABELS,
  runArchiveBatchClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import type { ArchiveBatchRunResult, MaskedDestination } from '../model/types';

interface ArchiveBatchRunnerProps {
  stats: AudioStorageStats;
  interviews: ArchiveOverviewData['interviews'];
  destinations: MaskedDestination[];
  onBatchFinished: () => Promise<void>;
}

const ALL_INTERVIEWS_VALUE = '__all__';

export function ArchiveBatchRunner({
  stats,
  interviews,
  destinations,
  onBatchFinished,
}: ArchiveBatchRunnerProps) {
  const enabledDestinations = destinations.filter((d) => d.isEnabled);
  const [selectedInterviewId, setSelectedInterviewId] = useState<string>(ALL_INTERVIEWS_VALUE);
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(() =>
    enabledDestinations.map((d) => d.id),
  );
  const [includeAbandoned, setIncludeAbandoned] = useState(false);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);
  const [deleteAfterSend, setDeleteAfterSend] = useState(true);

  const [running, setRunning] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const stopRequestedRef = useRef(false);
  const [summary, setSummary] = useState<{
    batchesRun: number;
    archivedFiles: number;
    deletedFiles: number;
    freedBytes: number;
    lastResult: ArchiveBatchRunResult;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleDestinationId(id: string, checked: boolean) {
    setSelectedDestIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  }

  const effectiveSelectedDestIds = selectedDestIds.filter((id) =>
    enabledDestinations.some((d) => d.id === id),
  );

  async function executeBatches(autoLoop: boolean) {
    if (effectiveSelectedDestIds.length === 0) {
      setErrorMsg('Pilih minimal 1 destinasi webhook yang aktif.');
      return;
    }

    setRunning(true);
    setAutoRunning(autoLoop);
    stopRequestedRef.current = false;
    setErrorMsg(null);

    let batchesRun = 0;
    let archivedFiles = 0;
    let deletedFiles = 0;
    let freedBytes = 0;

    try {
      while (true) {
        const res = await runArchiveBatchClient({
          ...(selectedInterviewId !== ALL_INTERVIEWS_VALUE
            ? { interviewId: selectedInterviewId }
            : {}),
          destinationIds: effectiveSelectedDestIds,
          includeAbandoned,
          includeSuperseded,
          deleteAfterSend,
        });

        batchesRun += 1;
        archivedFiles += res.archivedCount;
        deletedFiles += res.deletedCount;
        freedBytes += res.freedBytes;

        setSummary({
          batchesRun,
          archivedFiles,
          deletedFiles,
          freedBytes,
          lastResult: res,
        });

        await onBatchFinished();

        if (!autoLoop || stopRequestedRef.current || res.remainingFiles === 0 || res.archivedCount === 0) {
          break;
        }
      }
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Eksekusi batch gagal. File yang belum terkirim tetap aman di Supabase Storage.',
      );
      await onBatchFinished();
    } finally {
      setRunning(false);
      setAutoRunning(false);
    }
  }

  const hasCandidates =
    stats.unarchivedCompletedCount > 0 ||
    (includeAbandoned && stats.unarchivedAbandonedCount > 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ArchiveIcon className="size-4 text-muted-foreground" />
          <CardTitle className="text-base">Batch Bulk Archive (ZIP → Webhook → Purge)</CardTitle>
        </div>
        <CardDescription>
          Setiap batch memproses maksimal {ARCHIVE_LIMITS.BATCH_MAX_FILES} file atau{' '}
          {formatBytes(ARCHIVE_LIMITS.BATCH_MAX_RAW_BYTES)} audio agar aman dari timeout server. Audio
          hanya dihapus setelah seluruh bagian .zip terkonfirmasi diterima webhook.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {errorMsg ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}

        {summary ? (
          <Alert>
            <AlertDescription>
              Selesai {summary.batchesRun} batch: <strong>{summary.archivedFiles} file</strong>{' '}
              diarsipkan ({summary.lastResult.partsSent} part ZIP),{' '}
              <strong>{summary.deletedFiles} file</strong> dihapus dari Storage (
              {formatBytes(summary.freedBytes)} dibebaskan). Tersisa{' '}
              <strong>{summary.lastResult.remainingFiles} file</strong> (
              {formatBytes(summary.lastResult.remainingBytes)}).
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Filter Wawancara</FieldLabel>
            <Select
              value={selectedInterviewId}
              onValueChange={(value) => {
                if (value) setSelectedInterviewId(value);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih wawancara" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_INTERVIEWS_VALUE}>Semua Wawancara</SelectItem>
                {interviews.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.title} ({item.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Destinasi Pengiriman</FieldLabel>
            {enabledDestinations.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada destinasi aktif. Tambahkan atau aktifkan di bagian atas.
              </p>
            ) : (
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                {enabledDestinations.map((dest) => (
                  <label key={dest.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={effectiveSelectedDestIds.includes(dest.id)}
                      disabled={running}
                      onCheckedChange={(checked) =>
                        toggleDestinationId(dest.id, checked === true)
                      }
                    />
                    <span>{dest.name}</span>
                    <span className="text-xs text-muted-foreground">
                      ({ARCHIVE_PLATFORM_LABELS[dest.platform]})
                    </span>
                  </label>
                ))}
              </div>
            )}
          </Field>
        </div>

        <div className="flex flex-col gap-2.5 rounded-lg border border-border p-3 text-sm">
          <label className="flex items-center gap-2.5">
            <Checkbox
              checked={includeSuperseded}
              disabled={running}
              onCheckedChange={(c) => setIncludeSuperseded(c === true)}
            />
            <span>Sertakan audio take lama (revisi &ldquo;Ya, ubah&rdquo; / cabang lama)</span>
          </label>
          <label className="flex items-center gap-2.5">
            <Checkbox
              checked={includeAbandoned}
              disabled={running}
              onCheckedChange={(c) => setIncludeAbandoned(c === true)}
            />
            <span>
              Sertakan sesi <code>abandoned</code> ({stats.unarchivedAbandonedCount} file)
            </span>
          </label>
          <label className="flex items-center gap-2.5 font-medium">
            <Checkbox
              checked={deleteAfterSend}
              disabled={running}
              onCheckedChange={(c) => setDeleteAfterSend(c === true)}
            />
            <span>Otomatis hapus file audio di Supabase Storage setelah ZIP sukses terkirim</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={running || !hasCandidates || effectiveSelectedDestIds.length === 0}
            onClick={() => void executeBatches(false)}
          >
            {running && !autoRunning ? (
              <Spinner className="size-4" />
            ) : (
              <PlayIcon data-icon="inline-start" />
            )}
            Kirim 1 Batch Sekarang
          </Button>

          <Button
            type="button"
            variant="secondary"
            disabled={running || !hasCandidates || effectiveSelectedDestIds.length === 0}
            onClick={() => void executeBatches(true)}
          >
            {autoRunning ? <Spinner className="size-4" /> : <ArchiveIcon data-icon="inline-start" />}
            Auto-Kirim Semua Batch
          </Button>

          {autoRunning ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                stopRequestedRef.current = true;
              }}
            >
              <SquareIcon data-icon="inline-start" />
              Hentikan Setelah Batch Ini
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
