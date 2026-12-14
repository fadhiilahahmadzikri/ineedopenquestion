'use client';

import { useRef, useState } from 'react';
import { ArchiveIcon, PlayIcon, SquareIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { AudioStorageStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { cn, formatBytes } from '@/shared/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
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
import { archiveBatchPipeline } from '../model/destination-schemas';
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
  const enabledDestinations = destinations.filter(
    (d) => d.isEnabled && d.credentialHealthy !== false,
  );
  const hasCompletedOrAbandoned =
    stats.unarchivedCompletedCount > 0 || stats.unarchivedAbandonedCount > 0;
  const defaultIncludeInProgress = !hasCompletedOrAbandoned && stats.unarchivedInProgressCount > 0;

  const [selectedInterviewId, setSelectedInterviewId] = useState<string>(ALL_INTERVIEWS_VALUE);
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(() =>
    enabledDestinations.map((d) => d.id),
  );
  const [includeAbandoned, setIncludeAbandoned] = useState(false);
  const [includeInProgress, setIncludeInProgress] = useState(defaultIncludeInProgress);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);
  const [deleteAfterSend, setDeleteAfterSend] = useState(false);

  const [running, setRunning] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const stopRequestedRef = useRef(false);
  const [pendingAutoLoop, setPendingAutoLoop] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<{
    batchesRun: number;
    archivedFiles: number;
    deletedFiles: number;
    freedBytes: number;
    lastResult: ArchiveBatchRunResult;
  } | null>(null);

  function handleSelectMode(nextDeleteAfterSend: boolean) {
    setDeleteAfterSend(nextDeleteAfterSend);
    if (nextDeleteAfterSend) {
      setIncludeInProgress(false);
    } else if (!hasCompletedOrAbandoned && stats.unarchivedInProgressCount > 0) {
      setIncludeInProgress(true);
    }
  }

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

  function requestBatchExecution(autoLoop: boolean) {
    const res = archiveBatchPipeline.validate({
      ...(selectedInterviewId !== ALL_INTERVIEWS_VALUE
        ? { interviewId: selectedInterviewId }
        : {}),
      destinationIds: effectiveSelectedDestIds,
      includeAbandoned,
      includeInProgress: !deleteAfterSend && includeInProgress,
      includeSuperseded,
      deleteAfterSend,
    });
    if (!res.ok) {
      toast.error(res.firstError ?? 'Pilih minimal 1 saluran webhook yang aktif.');
      return;
    }
    setPendingAutoLoop(autoLoop);
  }

  async function executeBatches(autoLoop: boolean) {
    if (effectiveSelectedDestIds.length === 0) {
      toast.error('Pilih minimal 1 saluran webhook yang aktif.');
      return;
    }

    setPendingAutoLoop(null);
    setRunning(true);
    setAutoRunning(autoLoop);
    stopRequestedRef.current = false;

    let batchesRun = 0;
    let archivedFiles = 0;
    let deletedFiles = 0;
    let freedBytes = 0;

    try {
      while (true) {
        const effectiveIncludeInProgress = !deleteAfterSend && includeInProgress;
        const res = await runArchiveBatchClient({
          ...(selectedInterviewId !== ALL_INTERVIEWS_VALUE
            ? { interviewId: selectedInterviewId }
            : {}),
          destinationIds: effectiveSelectedDestIds,
          includeAbandoned,
          includeInProgress: effectiveIncludeInProgress,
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
      toast.success(
        archivedFiles > 0
          ? `${archivedFiles} file berhasil dikirim ke arsip.`
          : 'Proses pemeriksaan arsip selesai.',
      );
    } catch (error) {
      toast.error(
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
    (includeAbandoned && stats.unarchivedAbandonedCount > 0) ||
    (!deleteAfterSend && includeInProgress && stats.unarchivedInProgressCount > 0);

  return (
    <div className="flex flex-col gap-4">
      {summary ? (
        <Alert>
          <AlertDescription>
            {summary.deletedFiles > 0 ? (
              <>
                Selesai {summary.batchesRun} paket: <strong>{summary.archivedFiles} file</strong>{' '}
                diarsipkan ({summary.lastResult.partsSent} bagian ZIP),{' '}
                <strong>{summary.deletedFiles} file</strong> dibersihkan (
                {formatBytes(summary.freedBytes)} ruang dihemat). Tersisa{' '}
                <strong>{summary.lastResult.remainingFiles} file</strong>.
              </>
            ) : (
              <>
                Backup selesai ({summary.batchesRun} paket):{' '}
                <strong>{summary.archivedFiles} file</strong> dikirim ({summary.lastResult.partsSent}{' '}
                bagian ZIP). File audio asli di web tetap tersimpan. Tersisa{' '}
                <strong>{summary.lastResult.remainingFiles} file</strong> belum dikirim.
              </>
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      <Field>
        <FieldLabel>Mode Pengiriman</FieldLabel>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={running}
            onClick={() => handleSelectMode(false)}
            className={cn(
              'min-h-11 cursor-pointer rounded-xl border p-3 text-left transition-colors',
              !deleteAfterSend
                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                : 'border-border bg-card hover:bg-muted/40',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Backup Saja</span>
              {!deleteAfterSend ? (
                <Badge>Dipilih (Bawaan)</Badge>
              ) : (
                <Badge variant="outline">Bawaan Aman</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Kirim ZIP lengkap (.xlsx, .json &amp; audio). Rekaman di web tetap aman &amp; bisa
              diputar.
            </p>
          </button>

          <button
            type="button"
            disabled={running}
            onClick={() => handleSelectMode(true)}
            className={cn(
              'min-h-11 cursor-pointer rounded-xl border p-3 text-left transition-colors',
              deleteAfterSend
                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                : 'border-border bg-card hover:bg-muted/40',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Arsip &amp; Bersihkan</span>
              {deleteAfterSend ? <Badge>Dipilih</Badge> : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Kirim ZIP ke webhook, lalu hapus file audio asli dari object storage untuk menghemat
              kuota.
            </p>
          </button>
        </div>
      </Field>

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
        <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
          {enabledDestinations.map((dest) => (
            <label key={dest.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={effectiveSelectedDestIds.includes(dest.id)}
                disabled={running}
                onCheckedChange={(checked) => toggleDestinationId(dest.id, checked === true)}
              />
              <span>{dest.name}</span>
              <span className="text-xs text-muted-foreground">
                ({formatArchivePlatformLabel(dest.platform)})
              </span>
            </label>
          ))}
          {selectedInterviewId !== ALL_INTERVIEWS_VALUE && effectiveSelectedDestIds.length === 0 ? (
            <p className="pt-1 text-xs text-muted-foreground">
              Belum ada saluran yang otomatis terhubung ke wawancara ini. Centang saluran tujuan
              di atas atau atur tautannya di Integrasi Webhook.
            </p>
          ) : null}
        </div>
      </Field>

      {!deleteAfterSend && stats.unarchivedInProgressCount > 0 ? (
        <label className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm">
          <Checkbox
            checked={includeInProgress}
            disabled={running}
            onCheckedChange={(c) => setIncludeInProgress(c === true)}
          />
          <span>
            Sertakan rekaman sesi belum selesai ({stats.unarchivedInProgressCount} file) untuk di-backup
          </span>
        </label>
      ) : null}

      <Accordion className="border-t border-border/60 pt-1">
        <AccordionItem value="advanced-options" className="border-b-0">
          <AccordionTrigger className="text-xs text-muted-foreground hover:text-foreground">
            Opsi Cakupan Tambahan
          </AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-col gap-2.5 pt-2 text-sm">
              <label className="flex items-center gap-2.5">
                <Checkbox
                  checked={includeSuperseded}
                  disabled={running}
                  onCheckedChange={(c) => setIncludeSuperseded(c === true)}
                />
                <span>Sertakan rekaman lama sebelum jawaban diubah</span>
              </label>
              <label className="flex items-center gap-2.5">
                <Checkbox
                  checked={includeAbandoned}
                  disabled={running}
                  onCheckedChange={(c) => setIncludeAbandoned(c === true)}
                />
                <span>
                  Sertakan wawancara tidak dilanjutkan ({stats.unarchivedAbandonedCount} file)
                </span>
              </label>
              {deleteAfterSend && stats.unarchivedInProgressCount > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {stats.unarchivedInProgressCount} rekaman dari sesi sedang berlangsung dilindungi
                  dari penghapusan otomatis. Pilih mode Backup Saja bila ingin mengirimkannya.
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Maksimal {ARCHIVE_LIMITS.BATCH_MAX_FILES} rekaman (
                {formatBytes(ARCHIVE_LIMITS.BATCH_MAX_RAW_BYTES)}) per pengiriman.
              </p>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          type="button"
          size="sm"
          className="max-md:min-h-11"
          disabled={running || !hasCandidates || effectiveSelectedDestIds.length === 0}
          onClick={() => requestBatchExecution(false)}
        >
          {running && !autoRunning ? (
            <Spinner className="size-3.5" />
          ) : (
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {deleteAfterSend ? 'Arsipkan 1 Paket' : 'Kirim Backup (1 Paket)'}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="max-md:min-h-11"
          disabled={running || !hasCandidates || effectiveSelectedDestIds.length === 0}
          onClick={() => requestBatchExecution(true)}
        >
          {autoRunning ? (
            <Spinner className="size-3.5" />
          ) : (
            <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {deleteAfterSend ? 'Arsipkan Semua Otomatis' : 'Kirim Semua Backup'}
        </Button>

        {autoRunning ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="max-md:min-h-11"
            onClick={() => {
              stopRequestedRef.current = true;
            }}
          >
            <SquareIcon data-icon="inline-start" aria-hidden="true" />
            Hentikan
          </Button>
        ) : null}
      </div>

      <ConfirmActionDialog
        open={pendingAutoLoop !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAutoLoop(null);
        }}
        title={
          deleteAfterSend
            ? 'Kirim arsip dan hapus file di storage?'
            : 'Kirim paket backup sekarang?'
        }
        description={
          deleteAfterSend
            ? 'Paket ZIP akan dikirim ke saluran terpilih lalu rekaman audio sumber di object storage otomatis dibersihkan.'
            : 'Paket ZIP akan dikirim ke saluran terpilih sambil tetap menyimpan rekaman asli di object storage.'
        }
        confirmLabel={pendingAutoLoop ? 'Jalankan Otomatis' : 'Kirim 1 Paket'}
        variant={deleteAfterSend ? 'destructive' : 'default'}
        pending={running}
        onConfirm={() => {
          if (pendingAutoLoop !== null) {
            void executeBatches(pendingAutoLoop);
          }
        }}
      />
    </div>
  );
}
