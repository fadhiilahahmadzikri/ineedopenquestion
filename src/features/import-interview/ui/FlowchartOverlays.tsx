'use client';

import {
  InfoIcon,
  PlayIcon,
  Redo2Icon,
  RotateCcwIcon,
  SaveIcon,
  SquareIcon,
  Undo2Icon,
} from 'lucide-react';
import type { FlowchartEdgeColorKey, FlowchartEdgeColorsConfig } from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { APP_HOTKEYS } from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { useHotkeyCheatSheetControl } from '@/shared/ui/app-hotkeys-provider';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import { ShortcutHint } from '@/shared/ui/shortcut-hint';
import type { BuilderQuestion } from '../model/builder';
import type { FlowchartDiffResult } from '../model/flowchart-diff';
import {
  FLOWCHART_EDGE_COLOR_OPTIONS,
  resolveFlowchartEdgeColors,
} from '../model/interview-flowchart';
import type { FlowItState } from '../model/use-flowchart-flow-it';
import type { FlowchartHistoryEntry } from '../model/use-flowchart-history';
import type { FlowchartSearchController } from '../model/use-flowchart-search';
import { FlowchartFlowItDrawer } from './FlowchartFlowItDrawer';
import { FlowchartHistoryDock } from './FlowchartHistoryDock';
import { FlowchartSearchTopper } from './FlowchartSearchTopper';

interface FlowchartOverlaysProps {
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  unsavedActionCount: number;
  historyEntries: readonly FlowchartHistoryEntry[];
  activeTimelineIndex: number;
  previewIndex: number | null;
  previewDiff: FlowchartDiffResult | null;
  historySidebarOpen: boolean;
  onHistorySidebarOpenChange: (next: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onPreviewHistory: (index: number | null) => void;
  onCommitHistoryJump: (index: number) => void;
  onSave: () => void;
  guideOpen: boolean;
  onToggleGuide: () => void;
  onCloseGuide: () => void;
  flowItState: FlowItState;
  flowItNodeLabel: string;
  activeFlowQuestion: BuilderQuestion | null;
  onPauseFlowIt: () => void;
  onResumeFlowIt: () => void;
  onStopFlowIt: () => void;
  colorQuestion: BuilderQuestion | null;
  colorOrderNumber: number;
  onChangeNodeColor: (questionId: string, hex: string | undefined) => void;
  onCloseColorPicker: () => void;
  edgeColorsOpen: boolean;
  edgeColors?: FlowchartEdgeColorsConfig;
  onChangeEdgeColor: (key: FlowchartEdgeColorKey, hex: string | undefined) => void;
  onResetAllEdgeColors: () => void;
  onCloseEdgeColors: () => void;
  search: FlowchartSearchController;
  cleanViewActive?: boolean;
}

/**
 * Renders Flowchart Studio sliding drawers & bottom toolbars: top-center shortcut / branch
 * announcement drawer, top-right Flow It stage, bottom-center history diff dock,
 * bottom-right Undo/Redo/Save bar, and vertical-sliding color pickers.
 */
export function FlowchartOverlays({
  canUndo,
  canRedo,
  isDirty,
  unsavedActionCount,
  historyEntries,
  activeTimelineIndex,
  previewIndex,
  previewDiff,
  historySidebarOpen,
  onHistorySidebarOpenChange,
  onUndo,
  onRedo,
  onPreviewHistory,
  onCommitHistoryJump,
  onSave,
  guideOpen,
  onToggleGuide,
  onCloseGuide,
  flowItState,
  flowItNodeLabel,
  activeFlowQuestion,
  onPauseFlowIt,
  onResumeFlowIt,
  onStopFlowIt,
  colorQuestion,
  colorOrderNumber,
  onChangeNodeColor,
  onCloseColorPicker,
  edgeColorsOpen,
  edgeColors,
  onChangeEdgeColor,
  onResetAllEdgeColors,
  onCloseEdgeColors,
  search,
  cleanViewActive = false,
}: FlowchartOverlaysProps) {
  const { openCheatSheet } = useHotkeyCheatSheetControl();
  const isFlowSessionActive = flowItState.phase !== 'idle';
  const isPaused = flowItState.phase === 'paused';
  const isPausedAudio =
    isPaused &&
    (flowItState.pausedFromPhase === 'loading_audio' ||
      flowItState.pausedFromPhase === 'playing_audio' ||
      flowItState.pausedFromPhase === 'loading_post_media_audio' ||
      flowItState.pausedFromPhase === 'playing_post_media_audio');
  const isAwaitingBranch = flowItState.phase === 'awaiting_branch';
  const showPausedNonAudioBanner = isPaused && !isPausedAudio;
  const pickerHex =
    colorQuestion?.nodeColor ?? FLOWCHART_SIMULATION_CONFIG.DEFAULT_NODE_COLOR;
  const resolvedEdgeColors = resolveFlowchartEdgeColors(edgeColors);
  const hasEdgeColorOverrides = Boolean(
    edgeColors && Object.values(edgeColors).some((value) => Boolean(value)),
  );

  return (
    <>
      <FlowchartSearchTopper
        open={search.open && !isFlowSessionActive}
        query={search.query}
        totalCount={search.totalCount}
        results={search.results}
        onQueryChange={search.setQuery}
        onPreviewNode={search.setPreviewNodeId}
        onSelectResult={search.confirmResult}
        onClose={search.closeSearch}
      />

      <FloatingDrawer
        open={(guideOpen && !isFlowSessionActive && !search.open) || isAwaitingBranch || showPausedNonAudioBanner}
        onClose={isAwaitingBranch || showPausedNonAudioBanner ? undefined : onCloseGuide}
        direction="top"
        anchor="top-center"
        edgeStyle="flush"
        contained
        showHandle
        showCloseButton={!isAwaitingBranch && !showPausedNonAudioBanner}
        title={
          showPausedNonAudioBanner
            ? 'Simulasi dijeda'
            : isAwaitingBranch
              ? 'Pilih salah satu.'
              : 'Pintasan Editor Flowchart'
        }
        className={cn(
          isAwaitingBranch || showPausedNonAudioBanner
            ? 'w-64 text-center'
            : 'w-[min(28rem,calc(100%-1.5rem))]',
        )}
      >
        {showPausedNonAudioBanner ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Berhenti sementara di {flowItNodeLabel}.
            </p>
            <div className="flex items-center justify-center gap-1.5">
              <Button type="button" size="xs" onClick={onResumeFlowIt}>
                <PlayIcon data-icon="inline-start" className="size-3 fill-current" aria-hidden="true" />
                Lanjutkan
              </Button>
              <Button type="button" variant="destructive" size="xs" onClick={onStopFlowIt}>
                <SquareIcon data-icon="inline-start" className="size-3 fill-current" aria-hidden="true" />
                Hentikan
              </Button>
            </div>
          </div>
        ) : isAwaitingBranch ? (
          <p className="text-xs font-medium text-foreground">
            Klik label cabang di kanvas untuk melanjutkan simulasi.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ShortcutHint hotkey={APP_HOTKEYS['flowchart.undo']} />
                <span>Urungkan</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <ShortcutHint hotkey={APP_HOTKEYS['flowchart.redo']} />
                <span>Ulangi</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <ShortcutHint hotkey={APP_HOTKEYS['flowchart.copy']} />
                <span>/</span>
                <ShortcutHint hotkey={APP_HOTKEYS['flowchart.paste']} />
                <span>Salin & Tempel</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <ShortcutHint hotkey={APP_HOTKEYS['flowchart.delete']} />
                <span>Hapus terpilih</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-muted-foreground">
                Klik <strong>Simpan</strong> di kanan bawah untuk menerapkan perubahan.
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  onCloseGuide();
                  openCheatSheet();
                }}
              >
                Kelola Pintasan (?)
              </Button>
            </div>
          </div>
        )}
      </FloatingDrawer>

      <FlowchartFlowItDrawer
        flowItState={flowItState}
        flowItNodeLabel={flowItNodeLabel}
        activeFlowQuestion={activeFlowQuestion}
        onPauseFlowIt={onPauseFlowIt}
        onResumeFlowIt={onResumeFlowIt}
        onStopFlowIt={onStopFlowIt}
      />

      <FloatingDrawer
        open={colorQuestion !== null && !isFlowSessionActive}
        onClose={onCloseColorPicker}
        direction="bottom"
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

      <FloatingDrawer
        open={edgeColorsOpen && !isFlowSessionActive}
        onClose={onCloseEdgeColors}
        direction="top"
        anchor="top-right"
        edgeStyle="flush"
        contained
        showHandle
        title="Warna Panah Alur"
        description="Ubah warna jalur dan pill cabang lalu tekan Simpan."
        className="w-72 max-w-[calc(100%-1.5rem)]"
      >
        <div className="space-y-2.5">
          <div className="space-y-2">
            {FLOWCHART_EDGE_COLOR_OPTIONS.map((option) => {
              const customHex = edgeColors?.[option.key];
              const effectiveHex = resolvedEdgeColors[option.key];
              const isCustomized = Boolean(
                customHex && customHex.toLowerCase() !== option.defaultColor.toLowerCase(),
              );
              return (
                <div
                  key={option.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/60 px-2.5 py-2"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="color"
                      value={effectiveHex}
                      onChange={(event) => onChangeEdgeColor(option.key, event.target.value)}
                      aria-label={`Pilih warna panah ${option.label}`}
                      className="size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border bg-transparent p-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {option.label}
                      </span>
                      <span className="block truncate font-mono text-[10px] uppercase text-muted-foreground">
                        {isCustomized ? effectiveHex : `Bawaan (${option.defaultColor})`}
                      </span>
                    </span>
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={!isCustomized}
                    onClick={() => onChangeEdgeColor(option.key, undefined)}
                    aria-label={`Reset warna panah ${option.label}`}
                    title={`Reset warna ${option.label}`}
                  >
                    <RotateCcwIcon aria-hidden="true" />
                  </Button>
                </div>
              );
            })}
          </div>

          {hasEdgeColorOverrides ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onResetAllEdgeColors}
              className="w-full"
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              Reset Semua Default
            </Button>
          ) : null}
        </div>
      </FloatingDrawer>

      {!cleanViewActive || isFlowSessionActive ? (
        <>
          <FlowchartHistoryDock
            entries={historyEntries}
            activeIndex={activeTimelineIndex}
            previewIndex={previewIndex}
            unsavedActionCount={unsavedActionCount}
            previewDiff={previewDiff}
            expanded={historySidebarOpen}
            disabled={isFlowSessionActive}
            onExpandedChange={onHistorySidebarOpenChange}
            onPreviewHistory={onPreviewHistory}
            onCommitHistoryJump={onCommitHistoryJump}
          />

          <div
            role="toolbar"
            aria-label="Kontrol riwayat dan simpan flowchart"
            className="oq-bottom-toolbar-slide-up absolute right-3 bottom-3 left-3 z-20 flex items-center gap-1 rounded-xl bg-surface-tray/95 p-1 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] backdrop-blur-sm md:left-auto"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={!canUndo || isFlowSessionActive}
              onClick={onUndo}
              aria-label="Urungkan"
              title="Urungkan"
              className="relative hidden md:inline-flex"
            >
              <Undo2Icon aria-hidden="true" />
              <ShortcutHint
                hotkey={APP_HOTKEYS['flowchart.undo']}
                revealOnMod
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 shadow-xs"
              />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={!canRedo || isFlowSessionActive}
              onClick={onRedo}
              aria-label="Ulangi"
              title="Ulangi"
              className="relative hidden md:inline-flex"
            >
              <Redo2Icon aria-hidden="true" />
              <ShortcutHint
                hotkey={APP_HOTKEYS['flowchart.redo']}
                revealOnMod
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 shadow-xs"
              />
            </Button>

            <Button
              type="button"
              variant={guideOpen ? 'secondary' : 'ghost'}
              size="icon-xs"
              aria-pressed={guideOpen}
              disabled={isFlowSessionActive}
              onClick={onToggleGuide}
              aria-label="Pintasan Editor dan Riwayat"
              title="Pintasan Editor (?)"
              className="hidden md:inline-flex"
            >
              <InfoIcon aria-hidden="true" />
            </Button>

            <span className="mx-0.5 hidden h-4 w-px bg-border/70 md:block" aria-hidden="true" />

            <Button
              type="button"
              variant={isDirty ? 'default' : 'secondary'}
              size="sm"
              disabled={!isDirty || isFlowSessionActive}
              onClick={onSave}
              className={cn('w-full justify-center gap-1.5 md:w-auto', isDirty && 'shadow-sm')}
            >
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
              <span>Simpan</span>
              <ShortcutHint hotkey={APP_HOTKEYS['flowchart.save']} revealOnMod />
            </Button>
          </div>
        </>
      ) : null}
    </>
  );
}
