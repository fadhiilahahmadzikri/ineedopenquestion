'use client';

import { DownloadIcon, XIcon } from 'lucide-react';
import { formatBytes } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { useExportJobs, type ExportJobState } from '../model/export-jobs-provider';

function describeJobProgress(job: ExportJobState): { label: string; percent: number } {
  if (job.phase === 'fetching_data') {
    const percent =
      job.totalSessions > 0
        ? Math.round((job.fetchedSessions / job.totalSessions) * 35)
        : 12;
    const detail =
      job.totalSessions > 0
        ? `Memuat data (${job.fetchedSessions}/${job.totalSessions} sesi)…`
        : 'Memuat data jawaban…';
    return { label: detail, percent };
  }

  if (job.phase === 'downloading_media') {
    const mediaRatio = job.totalAudio > 0 ? job.completedAudio / job.totalAudio : 1;
    const percent = 35 + Math.round(mediaRatio * 55);
    const sizeNote = job.downloadedBytes > 0 ? ` · ${formatBytes(job.downloadedBytes)}` : '';
    const mediaWord = job.format === 'selfies_zip' ? 'foto selfie' : 'audio';
    const detail =
      job.totalAudio > 0
        ? `Mengunduh ${mediaWord} (${job.completedAudio}/${job.totalAudio}${sizeNote})…`
        : `Menyiapkan ${mediaWord}…`;
    return { label: detail, percent };
  }

  if (job.phase === 'building_file') {
    return { label: 'Menyusun berkas unduhan…', percent: 94 };
  }

  if (job.phase === 'completed') {
    const summaryNote =
      job.completedSummaryNote ??
      (job.missingAudioCount > 0 ? `${job.missingAudioCount} audio sudah diarsipkan` : null);
    const trailing = summaryNote ? ` · ${summaryNote}` : '';
    return {
      label: `Selesai (${formatBytes(job.downloadedBytes)})${trailing}`,
      percent: 100,
    };
  }

  if (job.phase === 'cancelled') {
    return { label: 'Dibatalkan', percent: 0 };
  }

  return { label: job.errorMessage ?? 'Gagal mengunduh', percent: 0 };
}

export function ExportJobsTray() {
  const { jobs, cancelJob, dismissJob } = useExportJobs();
  if (jobs.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-40 flex w-80 flex-col gap-2 sm:w-96"
    >
      {jobs.map((job) => {
        const isRunning =
          job.phase === 'fetching_data' ||
          job.phase === 'downloading_media' ||
          job.phase === 'building_file';
        const { label, percent } = describeJobProgress(job);

        return (
          <div
            key={job.id}
            className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-card/95 p-3.5 shadow-lg backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  {isRunning ? <Spinner className="size-3.5 shrink-0 text-primary" /> : null}
                  <p className="truncate text-sm font-medium text-foreground">{job.title}</p>
                </div>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {job.phase === 'completed' && job.downloadUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!job.downloadUrl) return;
                      const link = document.createElement('a');
                      link.href = job.downloadUrl;
                      link.download = job.filename;
                      link.click();
                    }}
                  >
                    <DownloadIcon className="size-3.5" aria-hidden="true" />
                    Unduh
                  </Button>
                ) : null}

                {isRunning ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => cancelJob(job.id)}
                  >
                    Batal
                  </Button>
                ) : (
                  <ActionIconButton
                    label="Tutup status unduhan"
                    size="icon-sm"
                    onClick={() => dismissJob(job.id)}
                    icon={<XIcon className="size-4" aria-hidden="true" />}
                  />
                )}
              </div>
            </div>

            {isRunning ? (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200"
                  style={{ width: `${Math.max(4, percent)}%` }}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
