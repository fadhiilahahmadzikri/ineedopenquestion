'use client';

import { useState, type MouseEvent } from 'react';
import {
  CloudUploadIcon,
  DownloadIcon,
  PlayIcon,
  RotateCcwIcon,
  ScissorsIcon,
  SparklesIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';
import {
  QUESTION_AUDIO_EXPORT_FORMAT_LIST,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
} from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';
import type { PreprocessedAudioSnapshot } from '../model/question-audio-preprocess.service';
import type { QuestionRecorderStage } from '../model/use-question-audio-recorder';

interface QuestionAudioPreprocessWorkbenchProps {
  snapshot: PreprocessedAudioSnapshot;
  stage: QuestionRecorderStage;
  vadEngine: QuestionAudioVadEngineId;
  exportFormat: QuestionAudioExportFormat;
  normalizeLoudness: boolean;
  previewPlaying: boolean;
  previewProgressSec: number;
  hasHealthyDrive: boolean;
  onSelectExportFormat: (format: QuestionAudioExportFormat) => void;
  onToggleNormalizeLoudness: (next: boolean) => void;
  onSetTrimBounds: (startSec: number, endSec: number) => void;
  onRerunAutoCut: (engine?: QuestionAudioVadEngineId) => void;
  onCutMiddleRange: (cutStartSec: number, cutEndSec: number) => void;
  onResetOriginal: () => void;
  onTogglePreview: () => void;
  onDownload: (format?: QuestionAudioExportFormat) => void;
  onSendToDrive: () => void;
  onDismiss: () => void;
}

function formatSecShort(sec: number): string {
  const safe = Math.max(0, sec);
  return `${safe.toFixed(2)}d`;
}

/**
 * Interactive pre-processing workbench rendered after recording or loading local audio.
 * Displays Silero VAD / spectral cut boundaries, allows Start/End trimming & middle cutting,
 * multi-format downloads (MP3/WAV/WebM/M4A/OGG), and direct handoff to Google Drive upload.
 */
export function QuestionAudioPreprocessWorkbench({
  snapshot,
  stage,
  vadEngine,
  exportFormat,
  normalizeLoudness,
  previewPlaying,
  previewProgressSec,
  hasHealthyDrive,
  onSelectExportFormat,
  onToggleNormalizeLoudness,
  onSetTrimBounds,
  onRerunAutoCut,
  onCutMiddleRange,
  onResetOriginal,
  onTogglePreview,
  onDownload,
  onSendToDrive,
  onDismiss,
}: QuestionAudioPreprocessWorkbenchProps) {
  const totalSec = Math.max(0.01, snapshot.workingTrack.durationSec);
  const keptSec = Math.max(0, snapshot.trimEndSec - snapshot.trimStartSec);
  const isBusy = stage === 'analyzing' || stage === 'exporting';

  const [middleCutOpen, setMiddleCutOpen] = useState(false);
  const [middleStart, setMiddleStart] = useState(() =>
    Number((snapshot.trimStartSec + keptSec * 0.35).toFixed(2)),
  );
  const [middleEnd, setMiddleEnd] = useState(() =>
    Number((snapshot.trimStartSec + keptSec * 0.65).toFixed(2)),
  );

  const startPct = Math.max(0, Math.min(100, (snapshot.trimStartSec / totalSec) * 100));
  const endPct = Math.max(startPct, Math.min(100, (snapshot.trimEndSec / totalSec) * 100));
  const playNeedlePct = previewPlaying
    ? Math.max(
        startPct,
        Math.min(endPct, ((snapshot.trimStartSec + previewProgressSec) / totalSec) * 100),
      )
    : null;

  function handleWaveformClick(e: MouseEvent<HTMLDivElement>) {
    if (isBusy) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedSec = Number((ratio * totalSec).toFixed(2));
    const distStart = Math.abs(clickedSec - snapshot.trimStartSec);
    const distEnd = Math.abs(clickedSec - snapshot.trimEndSec);
    if (distStart <= distEnd) {
      onSetTrimBounds(clickedSec, snapshot.trimEndSec);
    } else {
      onSetTrimBounds(snapshot.trimStartSec, clickedSec);
    }
  }

  return (
    <div
      data-slot="question-audio-preprocess-workbench"
      className="mt-2.5 flex flex-col gap-2.5 rounded-xl border border-border/80 bg-surface-tray p-3 shadow-[var(--shadow-clerk-tray)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground">Pra-Pemrosesan Audio</span>
          <span
            data-slot="vad-engine-badge"
            className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
          >
            {snapshot.vadEngineUsed === 'silero-vad-v5' ? 'Silero VAD v5' : 'Spektral Goertzel'}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            Asli {formatSecShort(snapshot.rawTrack.durationSec)} · Terpotong{' '}
            <strong className="font-semibold text-foreground">{formatSecShort(keptSec)}</strong>
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onDismiss}
          aria-label="Tutup workbench pra-pemrosesan"
          className="text-muted-foreground hover:text-foreground max-md:h-11 max-md:px-3"
        >
          <XIcon className="size-3.5" aria-hidden="true" />
          <span>Tutup</span>
        </Button>
      </div>

      {/* Interactive waveform visualizer showing cut silence zones vs active speech range */}
      <div
        role="region"
        aria-label="Pratinjau bentuk gelombang dan titik potong audio"
        onClick={handleWaveformClick}
        className="relative flex h-16 cursor-crosshair items-center gap-[2px] overflow-hidden rounded-lg border border-border/80 bg-[oklch(0.145_0.015_260)] px-2 py-2"
      >
        {snapshot.speechSegments.map((seg, idx) => {
          const leftPct = Math.max(0, Math.min(100, (seg.startSec / totalSec) * 100));
          const widthPct = Math.max(0.5, Math.min(100 - leftPct, ((seg.endSec - seg.startSec) / totalSec) * 100));
          return (
            <span
              key={`${seg.startSec}-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 bg-emerald-500/12"
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            />
          );
        })}

        {snapshot.workingTrack.peaks.map((peak, idx) => {
          const posPct = ((idx + 0.5) / snapshot.workingTrack.peaks.length) * 100;
          const isActiveBar = posPct >= startPct && posPct <= endPct;
          return (
            <span
              key={idx}
              aria-hidden="true"
              className={
                isActiveBar
                  ? 'relative z-10 min-w-[2px] flex-1 rounded-full bg-emerald-400/90 transition-colors'
                  : 'relative z-10 min-w-[2px] flex-1 rounded-full bg-zinc-600/55 transition-colors'
              }
              style={{ height: `${Math.max(14, Math.round(peak * 100))}%` }}
            />
          );
        })}

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-20 bg-black/45"
          style={{ width: `${startPct}%` }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 bg-black/45"
          style={{ width: `${Math.max(0, 100 - endPct)}%` }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-30 w-0.5 bg-amber-400"
          style={{ left: `${startPct}%` }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-30 w-0.5 bg-amber-400"
          style={{ left: `${endPct}%` }}
        />

        {playNeedlePct !== null ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-40 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
            style={{ left: `${playNeedlePct}%` }}
          />
        ) : null}
      </div>

      {/* Accessible keyboard & numeric trim controls */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          <span className="flex items-center justify-between font-medium text-foreground">
            <span>Awal Suara (Trim Start)</span>
            <span className="font-mono tabular-nums">{formatSecShort(snapshot.trimStartSec)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={Number(Math.max(0.01, snapshot.trimEndSec - 0.12).toFixed(2))}
            step={0.02}
            value={snapshot.trimStartSec}
            disabled={isBusy}
            aria-label="Atur batas awal suara"
            onChange={(e) => onSetTrimBounds(Number(e.target.value), snapshot.trimEndSec)}
            className="h-2 w-full cursor-pointer accent-emerald-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          <span className="flex items-center justify-between font-medium text-foreground">
            <span>Akhir Suara (Trim End)</span>
            <span className="font-mono tabular-nums">{formatSecShort(snapshot.trimEndSec)}</span>
          </span>
          <input
            type="range"
            min={Number(Math.min(totalSec, snapshot.trimStartSec + 0.12).toFixed(2))}
            max={Number(totalSec.toFixed(2))}
            step={0.02}
            value={snapshot.trimEndSec}
            disabled={isBusy}
            aria-label="Atur batas akhir suara"
            onChange={(e) => onSetTrimBounds(snapshot.trimStartSec, Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-emerald-500"
          />
        </label>
      </div>

      {!snapshot.hasSpeech ? (
        <p className="text-[11px] text-amber-600 dark:text-amber-400">
          Tidak terdeteksi vokal dominan; rentang penuh tetap dipertahankan. Geser slider jika perlu
          memotong manual.
        </p>
      ) : null}

      {middleCutOpen ? (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border/75 bg-background/60 p-2">
          <label className="flex flex-col gap-1 text-[11px]">
            <span>Potong dari (dtk)</span>
            <input
              type="number"
              min={0}
              max={totalSec}
              step={0.05}
              value={middleStart}
              onChange={(e) => setMiddleStart(Number(e.target.value))}
              className="h-8 w-24 rounded-md border border-border bg-input-surface px-2 font-mono text-xs tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px]">
            <span>Sampai (dtk)</span>
            <input
              type="number"
              min={0}
              max={totalSec}
              step={0.05}
              value={middleEnd}
              onChange={(e) => setMiddleEnd(Number(e.target.value))}
              className="h-8 w-24 rounded-md border border-border bg-input-surface px-2 font-mono text-xs tabular-nums"
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            disabled={isBusy || middleEnd <= middleStart}
            onClick={() => {
              onCutMiddleRange(middleStart, middleEnd);
              setMiddleCutOpen(false);
            }}
            className="max-md:h-11 max-md:px-3"
          >
            <span>Terapkan Potong Tengah</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setMiddleCutOpen(false)}
            className="max-md:h-11 max-md:px-3"
          >
            Batal
          </Button>
        </div>
      ) : null}

      {/* Processing indicator */}
      {stage === 'exporting' ? (
        <div className="px-1">
          <GranularProcessingIndicator
            variant="emerald-aurora"
            matrixShape="round"
            shelter="none"
            surfaceTone="adaptive"
            size="sm"
            messages="Memproses format & pemotongan audio..."
            ariaLabel="Memproses format & pemotongan audio..."
          />
        </div>
      ) : null}

      {/* Multi-engine VAD & cutting toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={isBusy}
            onClick={onTogglePreview}
            className="max-md:h-11 max-md:px-3"
          >
            {previewPlaying ? (
              <SquareIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span>{previewPlaying ? 'Hentikan' : 'Putar Hasil'}</span>
          </Button>

          <select
            aria-label="Pilih engine auto-potong VAD"
            value={vadEngine}
            disabled={isBusy}
            onChange={(e) => onRerunAutoCut(e.target.value as QuestionAudioVadEngineId)}
            className="h-7 rounded-md border border-border/80 bg-input-surface px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
          >
            <option value="auto">Engine: Auto (Silero VAD)</option>
            <option value="silero-vad-v5">Engine: Silero VAD v5</option>
            <option value="spectral-goertzel">Engine: Spektral Goertzel</option>
          </select>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isBusy}
            onClick={() => onRerunAutoCut()}
            className="max-md:h-11 max-md:px-3"
          >
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            <span>Auto-Potong</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isBusy}
            onClick={() => setMiddleCutOpen((v) => !v)}
            className="max-md:h-11 max-md:px-3"
          >
            <ScissorsIcon data-icon="inline-start" aria-hidden="true" />
            <span>Potong Tengah</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={isBusy}
            onClick={onResetOriginal}
            aria-label="Reset potongan ke audio asli"
            className="max-md:h-11 max-md:px-3"
          >
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none">
          <input
            type="checkbox"
            checked={normalizeLoudness}
            disabled={isBusy}
            onChange={(e) => onToggleNormalizeLoudness(e.target.checked)}
            className="size-3.5 rounded accent-emerald-600"
          />
          <span>Normalisasi Volume</span>
        </label>
      </div>

      {/* Multi-format download + direct Google Drive submission */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Pilih format ekspor audio"
            value={exportFormat}
            disabled={isBusy}
            onChange={(e) => onSelectExportFormat(e.target.value as QuestionAudioExportFormat)}
            className="h-8 rounded-md border border-border/80 bg-input-surface px-2 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
          >
            {QUESTION_AUDIO_EXPORT_FORMAT_LIST.map((fmt) => (
              <option key={fmt.id} value={fmt.id}>
                {fmt.label} (.{fmt.extension})
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={isBusy}
            onClick={() => onDownload()}
            className="max-md:h-11 max-md:px-3"
          >
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            <span>Unduh {exportFormat.toUpperCase()}</span>
          </Button>
        </div>

        <Button
          type="button"
          variant="default"
          size="xs"
          disabled={isBusy}
          onClick={onSendToDrive}
          className="max-md:h-11 max-md:px-3"
        >
          <CloudUploadIcon data-icon="inline-start" aria-hidden="true" />
          <span>
            {hasHealthyDrive
              ? 'Kirim ke Google Drive'
              : 'Hubungkan & Kirim ke Google Drive'}
          </span>
        </Button>
      </div>
    </div>
  );
}
