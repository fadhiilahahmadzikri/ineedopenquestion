'use client';

import { useRef, useState } from 'react';
import { ArchiveIcon, PlayIcon, SquareIcon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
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
import { runArchiveBatchClient, type ArchiveOverviewData } from '../api/archive.client';
import type { ArchiveBatchRunResult, MaskedDestination } from '../model/types';

interface ArchiveBatchRunnerProps {
  stats: AudioStorageStats;
  interviews: ArchiveOverviewData['interviews'];
  destinations: MaskedDestination[];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  onBatchFinished: () => Promise<void>;
}

const ALL_INTERVIEWS_VALUE = '__all__';

export function ArchiveBatchRunner({
  stats,
  interviews,
  destinations,
  interviewLinks,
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

  function handleSelectInterview(nextId: string | null) {
    if (!nextId) return;
    setSelectedInterviewId(nextId);

    if (nextId === ALL_INTERVIEWS_VALUE) {
      setSelectedDestIds(enabledDestinations.map((d) => d.id));
      return;
    }

    const linkedIds = new Set(
      interviewLinks
        .filter((link) => link.interviewId === nextId && link.isActive)
        .map((link) => link.destinationId),
    );
    setSelectedDestIds(enabledDestinations.filter((d) => linkedIds.has(d.id)).map((d) => d.id));
  }

  function toggleDestinationId(id: string, checked: boolean) {
    setSelectedDestIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  }

  const effectiveSelectedDestIds = selectedDestIds.filter((id) =>
    enabledDestinations.some((d) => d.id === id),
  );

  const selectedInterviewLabel =
    selectedInterviewId === ALL_INTERVIEWS_VALUE
      ? 'Semua Wawancara'
      : (interviews.find((item) => item.id === selectedInterviewId)?.title ?? 'Pilih wawancara');

  async function executeBatches(autoLoop: boolean) {
    if (effectiveSelectedDestIds.length === 0) {
      setErrorMsg('Pilih minimal 1 saluran webhook yang aktif.');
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

        if (
          !autoLoop ||
          stopRequestedRef.current ||
          res.remainingFiles === 0 ||
          res.archivedCount === 0
        ) {
          break;
        }
      }
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Pengiriman paket gagal. Rekaman yang belum terkirim tetap aman tersimpan.',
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
          <CardTitle className="text-base">Kirim &amp; Bersihkan Audio</CardTitle>
        </div>
        <CardDescription>
          Setiap pengiriman memproses maksimal {ARCHIVE_LIMITS.BATCH_MAX_FILES} rekaman atau{' '}
          {formatBytes(ARCHIVE_LIMITS.BATCH_MAX_RAW_BYTES)} sekaligus. File asli hanya dihapus
          setelah seluruh bagian ZIP terbukti diterima oleh saluran tujuan.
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
              Selesai {summary.batchesRun} paket: <strong>{summary.archivedFiles} file</strong>{' '}
              diarsipkan ({summary.lastResult.partsSent} bagian ZIP),{' '}
              <strong>{summary.deletedFiles} file</strong> dibersihkan (
              {formatBytes(summary.freedBytes)} ruang dihemat). Tersisa{' '}
              <strong>{summary.lastResult.remainingFiles} file</strong> (
              {formatBytes(summary.lastResult.remainingBytes)}).
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Pilih Wawancara</FieldLabel>
            <Select value={selectedInterviewId} onValueChange={handleSelectInterview}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih wawancara">{selectedInterviewLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_INTERVIEWS_VALUE}>Semua Wawancara</SelectItem>
                {interviews.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>Tujuan Pengiriman</FieldLabel>
            {enabledDestinations.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada saluran aktif. Tambahkan di menu Integrasi Webhook.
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
                      ({formatArchivePlatformLabel(dest.platform)})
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
            <span>Sertakan rekaman lama sebelum jawaban diubah narasumber</span>
          </label>
          <label className="flex items-center gap-2.5">
            <Checkbox
              checked={includeAbandoned}
              disabled={running}
              onCheckedChange={(c) => setIncludeAbandoned(c === true)}
            />
            <span>
              Sertakan wawancara yang tidak dilanjutkan ({stats.unarchivedAbandonedCount} file)
            </span>
          </label>
          <label className="flex items-center gap-2.5 font-medium">
            <Checkbox
              checked={deleteAfterSend}
              disabled={running}
              onCheckedChange={(c) => setDeleteAfterSend(c === true)}
            />
            <span>Otomatis hapus file audio setelah paket ZIP sukses terkirim</span>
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
            Kirim 1 Paket Sekarang
          </Button>

          <Button
            type="button"
            variant="secondary"
            disabled={running || !hasCandidates || effectiveSelectedDestIds.length === 0}
            onClick={() => void executeBatches(true)}
          >
            {autoRunning ? <Spinner className="size-4" /> : <ArchiveIcon data-icon="inline-start" />}
            Kirim Semua Secara Otomatis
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
              Hentikan Setelah Paket Ini
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
