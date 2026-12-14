'use client';

import { DownloadIcon, PauseIcon, PlayIcon, RotateCwIcon } from 'lucide-react';
import { isPreviouslyAnsweredRecord } from '@/entities/answer';
import type { SessionAnswerItem } from '@/features/export-responses';
import {
  formatInputMethodLabel,
  formatSupersededReasonLabel,
  formatTranscriptSourceLabel,
  formatTranscriptStatusLabel,
} from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { CopyClipboardButton } from '@/shared/ui/copy-clipboard-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Spinner } from '@/shared/ui/spinner';
import { WaveformScrubTimeline, type TrackDecodeStatus } from './WaveformScrubTimeline';

interface AnswerDetailModalProps {
  item: SessionAnswerItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trackStatus: TrackDecodeStatus;
  waveformPeaks: number[] | null;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  currentTime: number;
  durationSeconds: number;
  onEnsureLoaded: () => void;
  onTogglePlay: () => void;
  onSeekRatio: (ratio: number) => void;
  onRetryTranscript?: () => void;
  retryingTranscript?: boolean;
}

export function AnswerDetailModal({
  item,
  open,
  onOpenChange,
  trackStatus,
  waveformPeaks,
  isCurrentTrack,
  isPlaying,
  currentTime,
  durationSeconds,
  onEnsureLoaded,
  onTogglePlay,
  onSeekRatio,
  onRetryTranscript,
  retryingTranscript = false,
}: AnswerDetailModalProps) {
  if (!item) return null;

  const hasAudio = Boolean(item.audioStreamUrl);
  const transcriptText = item.transcript?.trim() ?? '';
  const hasTranscript = transcriptText.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <Badge variant="outline">#{item.questionNumber}</Badge>
            <span className="text-xs text-muted-foreground">
              {new Date(item.createdAt).toLocaleString('id-ID')}
            </span>
            {item.polarityLabel ? <Badge variant="subtle">{item.polarityLabel}</Badge> : null}
            {item.supersededAt ? (
              <Badge variant="subtle">
                Diganti ({formatSupersededReasonLabel(item.supersededReason ?? 'replaced')})
              </Badge>
            ) : null}
          </div>
          <DialogTitle className="pt-1 text-base leading-snug">{item.questionPrompt}</DialogTitle>
          <DialogDescription>
            {formatInputMethodLabel(item.inputMethod, item.degradedReason)} ·{' '}
            {item.inputMethod === 'text'
              ? formatTranscriptStatusLabel(item.transcriptStatus)
              : `${formatTranscriptSourceLabel(item.transcriptSource)} · ${formatTranscriptStatusLabel(item.transcriptStatus)}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <GroupedSection
            title="Transkrip Jawaban"
            action={
              hasTranscript ? (
                <CopyClipboardButton
                  value={transcriptText}
                  label="Salin transkrip jawaban"
                  copiedLabel="Transkrip tersalin"
                  className="md:-my-1.5"
                />
              ) : undefined
            }
          >
            <GroupedList>
              <GroupedListItem className="max-h-[42dvh] overflow-y-auto">
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {hasTranscript ? (
                    `“${item.transcript}”`
                  ) : item.transcriptStatus === 'pending' ? (
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <Spinner className="size-3.5" aria-hidden="true" />
                      Sedang mentranskrip audio di latar belakang…
                    </span>
                  ) : item.transcriptStatus === 'failed' ? (
                    <span className="text-amber-400">
                      Transkripsi gagal ({item.transcriptError ?? 'stt_failed'}). Rekaman audio tetap tersimpan.
                    </span>
                  ) : isPreviouslyAnsweredRecord(item) ? (
                    <span className="text-muted-foreground">
                      Sudah dijawab pada pertanyaan sebelumnya.
                    </span>
                  ) : (
                    <span className="text-muted-foreground">(Belum ada transkrip teks)</span>
                  )}
                </p>
                {item.transcriptStatus === 'failed' && item.audioPath && !item.audioArchivedAt && onRetryTranscript ? (
                  <div className="mt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={retryingTranscript}
                      onClick={onRetryTranscript}
                    >
                      {!retryingTranscript ? (
                        <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
                      ) : null}
                      Transkrip Ulang Audio
                    </Button>
                  </div>
                ) : null}
              </GroupedListItem>
            </GroupedList>
          </GroupedSection>

          {hasAudio ? (
            <GroupedSection title="Rekaman Audio">
              <GroupedList>
                <GroupedListItem className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <Button
                      type="button"
                      size="sm"
                      onClick={onTogglePlay}
                      aria-label={
                        isPlaying
                          ? `Jeda audio modal jawaban #${item.questionNumber}`
                          : `Putar audio modal jawaban #${item.questionNumber}`
                      }
                    >
                      {isPlaying ? (
                        <PauseIcon data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <PlayIcon data-icon="inline-start" aria-hidden="true" />
                      )}
                      {isPlaying ? 'Jeda' : 'Putar'}
                    </Button>

                    {item.audioDownloadUrl ? (
                      <Button
                        render={<a href={item.audioDownloadUrl} download="" />}
                        nativeButton={false}
                        variant="outline"
                        size="sm"
                      >
                        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                        Unduh Audio
                      </Button>
                    ) : null}
                  </div>

                  <WaveformScrubTimeline
                    status={trackStatus}
                    peaks={waveformPeaks}
                    currentTime={isCurrentTrack ? currentTime : 0}
                    duration={durationSeconds}
                    onEnsureLoaded={onEnsureLoaded}
                    onSeekRatio={onSeekRatio}
                  />
                </GroupedListItem>
              </GroupedList>
            </GroupedSection>
          ) : item.audioArchivedAt ? (
            <p className="text-xs text-muted-foreground">
              Rekaman suara telah dikirim ke arsip pada{' '}
              {new Date(item.audioArchivedAt).toLocaleString('id-ID')} dan dibersihkan dari
              penyimpanan.
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
