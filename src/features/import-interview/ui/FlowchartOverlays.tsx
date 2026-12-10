'use client';

import {
  InfoIcon,
  Redo2Icon,
  RotateCcwIcon,
  SaveIcon,
  SquareIcon,
  Undo2Icon,
} from 'lucide-react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import type { BuilderQuestion } from '../model/builder';
import type { FlowItState } from '../model/use-flowchart-flow-it';

interface FlowchartOverlaysProps {
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  guideOpen: boolean;
  onToggleGuide: () => void;
  onCloseGuide: () => void;
  flowItState: FlowItState;
  flowItNodeLabel: string;
  onStopFlowIt: () => void;
  colorQuestion: BuilderQuestion | null;
  colorOrderNumber: number;
  onChangeNodeColor: (questionId: string, hex: string | undefined) => void;
  onCloseColorPicker: () => void;
}

function resolveFlowItStatusText(state: FlowItState): string {
  if (state.audioError) return state.audioError;
  switch (state.phase) {
    case 'playing_audio':
      return 'Memutar audio pertanyaan...';
    case 'holding':
      return 'Berpindah ke pertanyaan berikutnya...';
    case 'awaiting_branch':
      return 'Pilih salah satu cabang pada jalur.';
    case 'completed':
      return 'Simulasi alur selesai.';
    default:
      return '';
  }
}

/**
 * Renders non-blocking Flowchart Studio overlays: bottom-right Undo/Redo/Save controls,
 * top-center shortcut guide drawer, top-right Flow It audio spectrum drawer, and bottom-right
 * node color picker drawer.
 */
export function FlowchartOverlays({
  canUndo,
  canRedo,
  isDirty,
  onUndo,
  onRedo,
  onSave,
  guideOpen,
  onToggleGuide,
  onCloseGuide,
  flowItState,
  flowItNodeLabel,
  onStopFlowIt,
  colorQuestion,
  colorOrderNumber,
  onChangeNodeColor,
  onCloseColorPicker,
}: FlowchartOverlaysProps) {
  const isPlaying = flowItState.phase !== 'idle';
  const pickerHex =
    colorQuestion?.nodeColor ?? FLOWCHART_SIMULATION_CONFIG.DEFAULT_NODE_COLOR;

  return (
    <>
      <FloatingDrawer
        open={guideOpen && !isPlaying}
        onClose={onCloseGuide}
        direction="top"
        anchor="top-center"
        contained
        showHandle
        title="Pintasan Editor Flowchart"
        className="w-[min(28rem,calc(100%-1.5rem))]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground ring-1 ring-border/80">
              Ctrl+Z
            </kbd>
            <span>Urungkan</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground ring-1 ring-border/80">
              Ctrl+R
            </kbd>
            <span>Ulangi</span>
          </span>
          <span className="text-[11px] text-muted-foreground">
            Klik <strong>Simpan</strong> di kanan bawah untuk menerapkan perubahan.
          </span>
        </div>
      </FloatingDrawer>

      <FloatingDrawer
        open={isPlaying}
        onClose={onStopFlowIt}
        direction="top"
        anchor="top-right"
        contained
        showHandle
        showCloseButton={false}
        title={flowItNodeLabel}
        description={resolveFlowItStatusText(flowItState)}
        headerExtra={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onStopFlowIt}
            aria-label="Hentikan simulasi alur"
            title="Hentikan simulasi"
            className="text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <SquareIcon className="size-3 fill-current" aria-hidden="true" />
          </Button>
        }
        className="w-64"
      >
        <div className="rounded-lg border border-white/10 bg-[#0b1220] px-2.5 py-1.5">
          <AudioWaveform
            levels={flowItState.spectrumBars}
            colorVariant="white"
            className="h-9"
          />
        </div>
      </FloatingDrawer>

      <FloatingDrawer
        open={colorQuestion !== null && !isPlaying}
        onClose={onCloseColorPicker}
        direction="right"
        anchor="bottom-right"
        contained
        showHandle
        title={colorOrderNumber > 0 ? `Warna Node #${colorOrderNumber}` : 'Warna Node'}
        description="Pilih warna aksen kartu dan ikon nomor."
        className="bottom-16 w-60"
      >
        {colorQuestion ? (
          <div className="flex items-center justify-between gap-2.5">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="color"
                value={pickerHex}
                onChange={(event) =>
                  onChangeNodeColor(colorQuestion.id, event.target.value)
                }
                aria-label={`Pilih warna node #${colorOrderNumber}`}
                className="size-9 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-border bg-transparent p-0.5"
              />
              <span className="font-mono text-xs font-medium uppercase text-foreground">
                {colorQuestion.nodeColor ?? 'Bawaan'}
              </span>
            </label>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={!colorQuestion.nodeColor}
              onClick={() => onChangeNodeColor(colorQuestion.id, undefined)}
              aria-label="Reset warna node"
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              Reset
            </Button>
          </div>
        ) : null}
      </FloatingDrawer>

      <div
        role="toolbar"
        aria-label="Kontrol riwayat dan simpan flowchart"
        className="absolute right-3 bottom-3 z-20 flex items-center gap-1 rounded-xl bg-surface-tray/95 p-1 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] backdrop-blur-sm"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={!canUndo || isPlaying}
          onClick={onUndo}
          aria-label="Urungkan (Ctrl+Z)"
          title="Urungkan (Ctrl+Z)"
        >
          <Undo2Icon aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={!canRedo || isPlaying}
          onClick={onRedo}
          aria-label="Ulangi (Ctrl+R)"
          title="Ulangi (Ctrl+R)"
        >
          <Redo2Icon aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant={guideOpen ? 'secondary' : 'ghost'}
          size="icon-xs"
          aria-pressed={guideOpen}
          disabled={isPlaying}
          onClick={onToggleGuide}
          aria-label="Pintasan Undo dan Redo"
          title="Pintasan Undo / Redo"
        >
          <InfoIcon aria-hidden="true" />
        </Button>

        <span className="mx-0.5 h-4 w-px bg-border/70" aria-hidden="true" />

        <Button
          type="button"
          variant={isDirty ? 'default' : 'secondary'}
          size="sm"
          disabled={!isDirty || isPlaying}
          onClick={onSave}
          className={cn('gap-1.5', isDirty && 'shadow-sm')}
        >
          <SaveIcon data-icon="inline-start" aria-hidden="true" />
          Simpan
        </Button>
      </div>
    </>
  );
}
