'use client';

import { PauseIcon, PlayIcon, SquareIcon } from 'lucide-react';
import type { QuestionAudioCaptureSourceMode } from '@/shared/config';
import { formatDurationMmSs } from '@/shared/lib/utils';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';

interface QuestionAudioRecordingTopperBarProps {
  sourceMode: QuestionAudioCaptureSourceMode;
  isArming: boolean;
  isPaused: boolean;
  elapsedMs: number;
  levels: number[];
  onPause: () => void;
  onResume: () => void;
  onStopAndProcess: () => void;
  onCancel: () => void;
}

/**
 * Non-blocking ambient top capture bar so the user can interact freely with
 * the Google TTS iframe below while recording and pause/resume/finish cleanly.
 */
export function QuestionAudioRecordingTopperBar({
  sourceMode,
  isArming,
  isPaused,
  elapsedMs,
  levels,
  onPause,
  onResume,
  onStopAndProcess,
  onCancel,
}: QuestionAudioRecordingTopperBarProps) {
  return (
    <div
      data-slot="studio-recording-ambient-bar"
      className="relative flex flex-col gap-2.5 overflow-hidden rounded-xl bg-[oklch(0.145_0.012_260)] p-3 text-zinc-100"
      style={{
        backgroundImage:
          'radial-gradient(65% 145% at 100% 0%, rgba(56, 189, 248, 0.16) 0%, rgba(16, 185, 129, 0.08) 46%, transparent 82%)',
      }}
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={
              isArming
                ? 'size-2 rounded-full bg-zinc-400'
                : isPaused
                  ? 'size-2 rounded-full bg-zinc-300'
                  : 'size-2 animate-pulse rounded-full bg-sky-400'
            }
            aria-hidden="true"
          />
          <span className="font-mono text-xs font-medium tabular-nums text-zinc-100">
            {isArming ? 'Menyiapkan izin...' : formatDurationMmSs(elapsedMs)}
          </span>
          <span className="text-xs text-zinc-300">
            {isArming
              ? 'Pilih tab aktif lalu bagikan audio'
              : isPaused
                ? 'Dijeda'
                : sourceMode === 'tab'
                  ? 'Merekam tab: klik Speak pada TTS'
                  : 'Merekam suara mikrofon'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isArming ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={isPaused ? onResume : onPause}
              className="text-zinc-200 hover:bg-white/10 hover:text-white max-md:h-11 max-md:px-3"
            >
              {isPaused ? (
                <PlayIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <PauseIcon data-icon="inline-start" aria-hidden="true" />
              )}
              <span>{isPaused ? 'Lanjutkan' : 'Pause'}</span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="default"
            size="xs"
            disabled={isArming}
            onClick={onStopAndProcess}
            className="bg-zinc-100 text-zinc-950 hover:bg-white max-md:h-11 max-md:px-3"
          >
            <SquareIcon data-icon="inline-start" aria-hidden="true" />
            <span>Selesai</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onCancel}
            className="text-zinc-300 hover:bg-white/10 hover:text-white max-md:h-11 max-md:px-3"
          >
            Batal
          </Button>
        </div>
      </div>

      {!isArming ? (
        <div className="relative z-10 rounded-lg bg-black/30 px-2.5 py-1.5">
          <AudioWaveform
            levels={isPaused ? [] : levels}
            colorVariant="gradient"
            className="h-8 w-full"
            ariaLabel="Spektrum rekaman langsung"
          />
        </div>
      ) : null}
    </div>
  );
}
