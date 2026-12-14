'use client';

import { ArchiveIcon, PlayIcon, SquareIcon } from 'lucide-react';
import type { AudioStorageStats } from '@/entities/answer';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { cn, formatBytes } from '@/shared/lib/utils';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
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
import type { ArchiveOverviewData } from '../api/archive.client';
import {
  ALL_INTERVIEWS_VALUE,
  useArchiveBatchQueue,
  type ArchiveBatchQueueController,
} from '../model/use-archive-batch-queue';
import type { ArchiveBatchSummary, MaskedDestination } from '../model/types';

interface ArchiveBatchRunnerProps {
  stats: AudioStorageStats;
  interviews: ArchiveOverviewData['interviews'];
  destinations: MaskedDestination[];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  onBatchFinished: () => Promise<ArchiveOverviewData | void | null>;
  queue?: ArchiveBatchQueueController;
  batches?: ArchiveBatchSummary[];
}

export function ArchiveBatchRunner({
  stats,
  interviews,
  destinations,
  interviewLinks,
  onBatchFinished,
  queue: externalQueue,
  batches = [],
}: ArchiveBatchRunnerProps) {
  const localQueue = useArchiveBatchQueue({
    stats,
    interviews,
    destinations,
    interviewLinks,
    batches,
    onRefreshOverview: async () => {
      const res = await onBatchFinished();
      return res ?? null;
    },
  });

  const q = externalQueue ?? localQueue;

  return (
    <div className="flex flex-col gap-4">
      {q.summary ? (
        <Alert>
          <AlertDescription>
            {q.summary.deletedFiles > 0 ? (
              <>
                Selesai {q.summary.batchesRun} paket: <strong>{q.summary.archivedFiles} file</strong>{' '}
                diarsipkan ({q.summary.lastResult.partsSent} bagian ZIP),{' '}
                <strong>{q.summary.deletedFiles} file</strong> dibersihkan (
                {formatBytes(q.summary.freedBytes)} ruang dihemat). Tersisa{' '}
                <strong>{q.summary.lastResult.remainingFiles} file</strong>.
              </>
            ) : (
              <>
                Backup selesai ({q.summary.batchesRun} paket):{' '}
                <strong>{q.summary.archivedFiles} file</strong> dikirim ({q.summary.lastResult.partsSent}{' '}
                bagian ZIP). File audio asli di web tetap tersimpan. Tersisa{' '}
                <strong>{q.summary.lastResult.remainingFiles} file</strong> belum dikirim.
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
            disabled={q.running}
            onClick={() => q.handleSelectMode(false)}
            className={cn(
              'min-h-11 cursor-pointer rounded-xl border p-3 text-left transition-colors',
              !q.deleteAfterSend
                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                : 'border-border bg-card hover:bg-muted/40',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Backup Saja</span>
              {!q.deleteAfterSend ? (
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
            disabled={q.running}
            onClick={() => q.handleSelectMode(true)}
            className={cn(
              'min-h-11 cursor-pointer rounded-xl border p-3 text-left transition-colors',
              q.deleteAfterSend
                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                : 'border-border bg-card hover:bg-muted/40',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Arsip &amp; Bersihkan</span>
              {q.deleteAfterSend ? <Badge>Dipilih</Badge> : null}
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
        <Select value={q.selectedInterviewId} onValueChange={q.handleSelectInterview}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Pilih wawancara">{q.selectedInterviewLabel}</SelectValue>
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
          {q.enabledDestinations.map((dest) => (
            <label key={dest.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={q.effectiveSelectedDestIds.includes(dest.id)}
                disabled={q.running}
                onCheckedChange={(checked) => q.toggleDestinationId(dest.id, checked === true)}
              />
              <span>{dest.name}</span>
              <span className="text-xs text-muted-foreground">
                ({formatArchivePlatformLabel(dest.platform)})
              </span>
            </label>
          ))}
          {q.selectedInterviewId !== ALL_INTERVIEWS_VALUE && q.effectiveSelectedDestIds.length === 0 ? (
            <p className="pt-1 text-xs text-muted-foreground">
              Belum ada saluran yang otomatis terhubung ke wawancara ini. Centang saluran tujuan
              di atas atau atur tautannya di menu Konektor (bagian Backup).
            </p>
          ) : null}
        </div>
      </Field>

      {!q.deleteAfterSend && stats.unarchivedInProgressCount > 0 ? (
        <label className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm">
          <Checkbox
            checked={q.includeInProgress}
            disabled={q.running}
            onCheckedChange={(c) => q.setIncludeInProgress(c === true)}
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
                  checked={q.includeSuperseded}
                  disabled={q.running}
                  onCheckedChange={(c) => q.setIncludeSuperseded(c === true)}
                />
                <span>Sertakan rekaman lama sebelum jawaban diubah</span>
              </label>
              <label className="flex items-center gap-2.5">
                <Checkbox
                  checked={q.includeAbandoned}
                  disabled={q.running}
                  onCheckedChange={(c) => q.setIncludeAbandoned(c === true)}
                />
                <span>
                  Sertakan wawancara tidak dilanjutkan ({stats.unarchivedAbandonedCount} file)
                </span>
              </label>
              {q.deleteAfterSend && stats.unarchivedInProgressCount > 0 ? (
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
          disabled={q.running || !q.hasCandidates || q.effectiveSelectedDestIds.length === 0}
          onClick={() => q.requestBatchExecution(false)}
        >
          {q.running && !q.autoRunning ? (
            <Spinner className="size-3.5" />
          ) : (
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {q.deleteAfterSend ? 'Arsipkan 1 Paket' : 'Kirim Backup (1 Paket)'}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="max-md:min-h-11"
          disabled={q.running || !q.hasCandidates || q.effectiveSelectedDestIds.length === 0}
          onClick={() => q.requestBatchExecution(true)}
        >
          {q.autoRunning ? (
            <Spinner className="size-3.5" />
          ) : (
            <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {q.deleteAfterSend ? 'Arsipkan Semua Otomatis' : 'Kirim Semua Backup'}
        </Button>

        {q.autoRunning ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="max-md:min-h-11"
            onClick={q.requestStop}
          >
            <SquareIcon data-icon="inline-start" aria-hidden="true" />
            Hentikan
          </Button>
        ) : null}
      </div>

      {q.running ? (
        <p className="text-xs text-muted-foreground">
          Pengiriman berjalan di latar belakang. Anda boleh menutup jendela ini dan memantau
          kemajuannya langsung pada Riwayat Pengiriman Arsip.
        </p>
      ) : null}

      <ConfirmActionDialog
        open={q.pendingAutoLoop !== null}
        onOpenChange={(open) => {
          if (!open) q.setPendingAutoLoop(null);
        }}
        title={
          q.deleteAfterSend
            ? 'Kirim arsip dan hapus file di storage?'
            : 'Kirim paket backup sekarang?'
        }
        description={
          q.deleteAfterSend
            ? 'Paket ZIP akan dikirim ke saluran terpilih lalu rekaman audio sumber di object storage otomatis dibersihkan.'
            : 'Paket ZIP akan dikirim ke saluran terpilih sambil tetap menyimpan rekaman asli di object storage.'
        }
        confirmLabel={q.pendingAutoLoop ? 'Jalankan Otomatis' : 'Kirim 1 Paket'}
        variant={q.deleteAfterSend ? 'destructive' : 'default'}
        pending={q.running}
        onConfirm={() => {
          if (q.pendingAutoLoop !== null) {
            void q.executeBatches(q.pendingAutoLoop);
          }
        }}
      />
    </div>
  );
}
