'use client';

import { MicIcon, MonitorSpeakerIcon, ShieldCheckIcon, SquareIcon, UnplugIcon } from 'lucide-react';
import type { QuestionAudioCaptureSourceMode } from '@/shared/config';
import { cn, formatDurationMmSs } from '@/shared/lib/utils';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';
import type { QuestionRecorderStage } from '../model/use-question-audio-recorder';

export interface QuestionAudioRecorderDockProps {
  sourceMode: QuestionAudioCaptureSourceMode;
  stage: QuestionRecorderStage;
  elapsedMs: number;
  levels: number[];
  isSessionArmed: boolean;
  isSourceSupported: boolean;
  errorMessage: string | null;
  onSelectSourceMode: (mode: QuestionAudioCaptureSourceMode) => void;
  onArmSource: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onReleaseSessionPermission: () => void;
  onPickLocalFileForTrim?: () => void;
  embedded?: boolean;
}

/**
 * Compact session-aware audio recorder bar embedded above Google TTS iframe or inline
 * in QuestionAudioField. Lets admins arm tab/mic permission once per builder session
 * and capture directly inside the active tab without switching apps.
 */
export function QuestionAudioRecorderDock({
  sourceMode,
  stage,
  elapsedMs,
  levels,
  isSessionArmed,
  isSourceSupported,
  errorMessage,
  onSelectSourceMode,
  onArmSource,
  onStartRecording,
  onStopRecording,
  onCancelRecording,
  onReleaseSessionPermission,
  onPickLocalFileForTrim,
  embedded = false,
}: QuestionAudioRecorderDockProps) {
  const isRecording = stage === 'recording';
  const isArming = stage === 'arming';
  const isAnalyzing = stage === 'analyzing';
  const isBusy = isRecording || isArming || isAnalyzing || stage === 'exporting';

  return (
    <div
      data-slot="question-audio-recorder-dock"
      className={cn(
        'flex flex-col gap-2 rounded-lg border px-2.5 py-2',
        isRecording
          ? 'border-rose-500/45 bg-[oklch(0.15_0.015_15)] text-zinc-100'
          : embedded
            ? 'border-border/70 bg-background/60'
            : 'mt-2 border-border/80 bg-surface-tray',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Sumber rekaman audio"
            className="inline-flex rounded-md border border-border/75 bg-muted/40 p-0.5"
          >
            <button
              type="button"
              disabled={isBusy}
              aria-pressed={sourceMode === 'tab'}
              onClick={() => onSelectSourceMode('tab')}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:h-11',
                sourceMode === 'tab'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <MonitorSpeakerIcon className="size-3.5" aria-hidden="true" />
              <span>Audio Tab</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              aria-pressed={sourceMode === 'mic'}
              onClick={() => onSelectSourceMode('mic')}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:h-11',
                sourceMode === 'mic'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <MicIcon className="size-3.5" aria-hidden="true" />
              <span>Mikrofon</span>
            </button>
          </div>

          {isSessionArmed ? (
            <span
              data-slot="session-capture-armed-badge"
              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
            >
              <ShieldCheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{sourceMode === 'tab' ? 'Izin Tab Aktif (Sesi)' : 'Mikrofon Siap'}</span>
              {!isRecording ? (
                <button
                  type="button"
                  onClick={onReleaseSessionPermission}
                  aria-label="Putuskan izin rekam sesi ini"
                  className="ml-0.5 inline-flex size-4 items-center justify-center rounded-xs text-current/80 hover:bg-emerald-500/20 hover:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <UnplugIcon className="size-3" aria-hidden="true" />
                </button>
              ) : null}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isRecording ? (
            <>
              <span
                className="inline-flex items-center gap-1.5 px-1.5 font-mono text-xs tabular-nums text-rose-200"
                aria-label="Durasi rekaman"
              >
                <span className="size-2 animate-pulse rounded-full bg-rose-500" aria-hidden="true" />
                {formatDurationMmSs(elapsedMs)}
              </span>
              <Button
                type="button"
                variant="default"
                size="xs"
                onClick={onStopRecording}
                className="bg-emerald-600 text-white hover:bg-emerald-700 max-md:h-11 max-md:px-3"
              >
                <SquareIcon className="size-3.5" aria-hidden="true" />
                <span>Selesai & Auto-Potong</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onCancelRecording}
                className="text-zinc-200 hover:bg-white/10 hover:text-white max-md:h-11 max-md:px-3"
              >
                Batal
              </Button>
            </>
          ) : (
            <>
              {!isSessionArmed && isSourceSupported ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={isBusy}
                  onClick={onArmSource}
                  className="max-md:h-11 max-md:px-3"
                >
                  <span>Siapkan Izin</span>
                </Button>
              ) : null}

              <Button
                type="button"
                variant="default"
                size="xs"
                disabled={isBusy || !isSourceSupported}
                onClick={onStartRecording}
                className="max-md:h-11 max-md:px-3"
              >
                <span className="size-2 rounded-full bg-rose-400" aria-hidden="true" />
                <span>
                  {isArming
                    ? 'Meminta Izin...'
                    : isSessionArmed
                      ? 'Mulai Rekam'
                      : sourceMode === 'tab'
                        ? 'Rekam Audio Tab'
                        : 'Rekam Suara'}
                </span>
              </Button>

              {onPickLocalFileForTrim ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={isBusy}
                  onClick={onPickLocalFileForTrim}
                  className="max-md:h-11 max-md:px-3"
                >
                  <span>Potong File Lokal</span>
                </Button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {isRecording ? (
        <div className="flex items-center gap-2 rounded-md border border-white/10 bg-black/35 px-2.5 py-1.5">
          <AudioWaveform
            levels={levels}
            colorVariant="gradient"
            className="h-7 flex-1"
            ariaLabel="Spektrum rekaman langsung"
          />
          <span className="text-[11px] text-zinc-300">
            {sourceMode === 'tab' ? 'Klik Speak pada TTS' : 'Berbicara ke mikrofon'}
          </span>
        </div>
      ) : null}

      {isAnalyzing ? (
        <div className="flex items-center px-1 py-0.5">
          <GranularProcessingIndicator
            variant="emerald-aurora"
            matrixShape="round"
            shelter="none"
            surfaceTone="adaptive"
            size="sm"
            messages="Memindai ucapan & auto-potong via Silero VAD..."
            ariaLabel="Memindai ucapan & auto-potong via Silero VAD..."
          />
        </div>
      ) : null}

      {!isSourceSupported ? (
        <p className="text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
          {sourceMode === 'tab'
            ? 'Rekam Audio Tab membutuhkan browser desktop modern (Chrome/Edge HTTPS). Anda bisa memilih mode Mikrofon.'
            : 'Browser ini belum mendukung capture mikrofon langsung.'}
        </p>
      ) : null}

      {stage === 'error' && errorMessage ? (
        <p role="alert" className="text-xs leading-relaxed text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
