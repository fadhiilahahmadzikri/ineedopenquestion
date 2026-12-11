'use client';

import { useEffect, useRef } from 'react';
import { ChevronRightIcon, DownloadIcon, PauseIcon, PlayIcon, RotateCwIcon } from 'lucide-react';
import { isPreviouslyAnsweredRecord } from '@/entities/answer';
import type { SessionAnswerItem } from '@/features/export-responses';
import { formatSupersededReasonLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import type { AmbientAudioSource } from '@/shared/lib/voice';
import { ActionIconLink } from '@/shared/ui/action-icon-button';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { FluidAmbientCover } from '@/shared/ui/fluid-ambient-cover';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { Spinner } from '@/shared/ui/spinner';
import { WaveformScrubTimeline, type TrackDecodeStatus } from './WaveformScrubTimeline';

interface AnswerRecordCardProps {
  item: SessionAnswerItem;
  trackStatus: TrackDecodeStatus;
  waveformPeaks: number[] | null;
  isCurrentTrack: boolean;
  isPlaying: boolean;
  currentTime: number;
  durationSeconds: number;
  audioSource?: AmbientAudioSource | null;
  onVisible: () => void;
  onEnsureLoaded: () => void;
  onTogglePlay: () => void;
  onSeekRatio: (ratio: number) => void;
  onOpenDetail: () => void;
  onRetryTranscript?: () => void;
  retryingTranscript?: boolean;
}

export function AnswerRecordCard({
  item,
  trackStatus,
  waveformPeaks,
  isCurrentTrack,
  isPlaying,
  currentTime,
  durationSeconds,
  audioSource,
  onVisible,
  onEnsureLoaded,
  onTogglePlay,
  onSeekRatio,
  onOpenDetail,
  onRetryTranscript,
  retryingTranscript = false,
}: AnswerRecordCardProps) {
  const hasAudio = Boolean(item.audioStreamUrl);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const onVisibleRef = useRef(onVisible);

  useEffect(() => {
    onVisibleRef.current = onVisible;
  });

  useEffect(() => {
    if (!hasAudio) return;
    const node = cardRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      onVisibleRef.current();
      return;
    }

    let triggered = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (triggered) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            triggered = true;
            onVisibleRef.current();
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '200px 0px' },
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [hasAudio]);

  return (
    <GroupedListItem
      ref={cardRef}
      className={cn(
        'flex flex-col gap-4 py-4 sm:flex-row sm:items-stretch sm:gap-5 sm:py-5',
        item.supersededAt && 'opacity-70',
      )}
    >
      <FluidAmbientCover
        audioSource={isPlaying ? audioSource : null}
        interactive={hasAudio}
        tone="obsidian"
        onTogglePlay={onTogglePlay}
        overlayLabel={String(item.questionNumber)}
        ariaLabel={
          isPlaying
            ? `Jeda rekaman pertanyaan ${item.questionNumber}`
            : `Putar rekaman pertanyaan ${item.questionNumber}`
        }
        className="h-28 w-full sm:h-auto sm:w-32"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {hasAudio ? (
              <Button
                type="button"
                size="icon"
                onClick={onTogglePlay}
                aria-label={
                  isPlaying
                    ? `Jeda jawaban #${item.questionNumber}`
                    : `Putar jawaban #${item.questionNumber}`
                }
                className="size-11 shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isPlaying ? (
                  <PauseIcon className="size-5 fill-current" aria-hidden="true" />
                ) : (
                  <PlayIcon className="size-5 translate-x-[1px] fill-current" aria-hidden="true" />
                )}
              </Button>
            ) : null}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span>{new Date(item.createdAt).toLocaleString('id-ID')}</span>
                {item.polarityLabel ? (
                  <Badge variant="subtle">{item.polarityLabel}</Badge>
                ) : null}
                {item.supersededAt ? (
                  <Badge variant="subtle">
                    Diganti ({formatSupersededReasonLabel(item.supersededReason ?? 'replaced')})
                  </Badge>
                ) : null}
              </div>

              <h3 className="text-sm font-semibold leading-snug text-foreground sm:text-base">
                {item.questionPrompt}
              </h3>
            </div>
          </div>

          {item.audioDownloadUrl ? (
            <div className="flex shrink-0 items-center">
              <ActionIconLink
                href={item.audioDownloadUrl}
                download
                label="Unduh rekaman audio"
                variant="outline"
                size="icon-sm"
                icon={<DownloadIcon className="size-4" aria-hidden="true" />}
              />
            </div>
          ) : null}
        </div>

        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 min-h-[2.85rem] flex-1 text-sm leading-relaxed text-foreground/95">
            {item.transcript && item.transcript.length > 0 ? (
              `“${item.transcript}”`
            ) : item.transcriptStatus === 'pending' ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Spinner className="size-3.5" aria-hidden="true" />
                Sedang mentranskrip audio…
              </span>
            ) : item.transcriptStatus === 'failed' ? (
              <span className="text-amber-400">
                Transkripsi gagal ({item.transcriptError ?? 'stt_failed'})
              </span>
            ) : isPreviouslyAnsweredRecord(item) ? (
              <span className="text-muted-foreground">
                Sudah dijawab pada pertanyaan sebelumnya.
              </span>
            ) : (
              <span className="text-muted-foreground">(Belum ada transkrip teks)</span>
            )}
          </p>

          <div className="flex shrink-0 items-center gap-1">
            {item.transcriptStatus === 'failed' && item.audioPath && !item.audioArchivedAt && onRetryTranscript ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={retryingTranscript}
                onClick={onRetryTranscript}
                aria-label={`Transkrip ulang jawaban #${item.questionNumber}`}
              >
                <RotateCwIcon
                  data-icon="inline-start"
                  className={cn(retryingTranscript && 'animate-spin')}
                  aria-hidden="true"
                />
                Coba Lagi
              </Button>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpenDetail}
              aria-label={`Lihat detail jawaban #${item.questionNumber}`}
              className="text-muted-foreground hover:text-foreground"
            >
              Detail
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {hasAudio ? (
          <WaveformScrubTimeline
            status={trackStatus}
            peaks={waveformPeaks}
            currentTime={isCurrentTrack ? currentTime : 0}
            duration={durationSeconds}
            onEnsureLoaded={onEnsureLoaded}
            onSeekRatio={onSeekRatio}
          />
        ) : item.audioArchivedAt ? (
          <p className="text-xs text-muted-foreground">
            Rekaman suara telah dikirim ke arsip pada{' '}
            {new Date(item.audioArchivedAt).toLocaleString('id-ID')} dan dibersihkan dari
            penyimpanan.
          </p>
        ) : null}
      </div>
    </GroupedListItem>
  );
}
