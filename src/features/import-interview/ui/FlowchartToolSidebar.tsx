'use client';

import type { DragEvent } from 'react';
import {
  ActivityIcon,
  ArrowDownUpIcon,
  ArrowLeftRightIcon,
  EyeIcon,
  FileCode2Icon,
  FilePlus2Icon,
  LayoutGridIcon,
  MapIcon,
  Maximize2Icon,
  MinusIcon,
  MoreHorizontalIcon,
  PaletteIcon,
  XIcon,
} from 'lucide-react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type {
  FlowchartCanvasChromeMode,
  FlowchartNodeViewMode,
} from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  FLOWCHART_DIAGRAM_PALETTE_ITEMS,
  FLOWCHART_PALETTE_DRAG_MIME,
  type FlowchartDiagramPaletteKind,
} from '../lib/node-shape';

function DiagramShapeGlyph({ kind }: { kind: FlowchartDiagramPaletteKind }) {
  if (kind === 'process_rect') {
    return (
      <svg
        width="18"
        height="14"
        viewBox="0 0 18 14"
        fill="none"
        className="shrink-0 text-primary-foreground"
        aria-hidden="true"
      >
        <rect x="1" y="2" width="16" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  const strokeTone = kind === 'start_flow' ? 'text-emerald-500' : 'text-indigo-400';
  return (
    <svg
      width="18"
      height="14"
      viewBox="0 0 18 14"
      fill="none"
      className={cn('shrink-0', strokeTone)}
      aria-hidden="true"
    >
      <rect x="1" y="2.5" width="16" height="9" rx="4.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

const ARROW_STYLE_OPTIONS: Array<{ value: FlowchartArrowStyle; label: string }> = [
  { value: 'orthogonal', label: 'Ortogonal' },
  { value: 'curved', label: 'Melengkung' },
  { value: 'straight', label: 'Lurus' },
];

interface FlowchartToolSidebarProps {
  open: boolean;
  onCloseMobile?: () => void;
  orientation: FlowchartOrientation;
  onChangeOrientation: (next: FlowchartOrientation) => void;
  arrowStyle: FlowchartArrowStyle;
  onChangeArrowStyle: (next: FlowchartArrowStyle) => void;
  edgePattern: FlowchartEdgePattern;
  onChangeEdgePattern: (next: FlowchartEdgePattern) => void;
  animateEdges: boolean;
  onToggleAnimateEdges: () => void;
  highlightWidth: number;
  onChangeHighlightWidth: (nextWidth: number) => void;
  edgeColorsOpen: boolean;
  onToggleEdgeColors: () => void;
  nodeViewMode: FlowchartNodeViewMode;
  onChangeNodeViewMode: (next: FlowchartNodeViewMode) => void;
  canvasChromeMode: FlowchartCanvasChromeMode;
  onToggleCleanView: () => void;
  minimapOpen: boolean;
  onToggleMinimap: () => void;
  isFlowPlaying: boolean;
  onOpenNewWorkspace: () => void;
  onPaletteAction: (kind: FlowchartDiagramPaletteKind) => void;
  onAutoLayout: () => void;
  onOpenPuml: () => void;
}

/**
 * Internal Left Bento Tools Sidebar nested cleanly inside Mode Flowchart canvas shell.
 * Organizes node creation, layout orientation, line pattern (Solid/Dashed), independent
 * rail animation toggle, edge colors, and PUML sync without crowding the modal header.
 */
export function FlowchartToolSidebar({
  open,
  onCloseMobile,
  orientation,
  onChangeOrientation,
  arrowStyle,
  onChangeArrowStyle,
  edgePattern,
  onChangeEdgePattern,
  animateEdges,
  onToggleAnimateEdges,
  highlightWidth,
  onChangeHighlightWidth,
  edgeColorsOpen,
  onToggleEdgeColors,
  nodeViewMode,
  onChangeNodeViewMode,
  canvasChromeMode,
  onToggleCleanView,
  minimapOpen,
  onToggleMinimap,
  isFlowPlaying,
  onOpenNewWorkspace,
  onPaletteAction,
  onAutoLayout,
  onOpenPuml,
}: FlowchartToolSidebarProps) {
  const handlePaletteDragStart = (
    event: DragEvent<HTMLButtonElement>,
    kind: FlowchartDiagramPaletteKind,
  ) => {
    if (isFlowPlaying) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(FLOWCHART_PALETTE_DRAG_MIME, kind);
    event.dataTransfer.effectAllowed = 'move';
  };
  return (
    <BentoWorkspaceSidebar
      open={open}
      side="left"
      widthClassName="md:w-56"
      aria-label="Bilah alat kanvas flowchart"
    >
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
        <span className="text-[11px] font-semibold tracking-tight text-foreground">
          Alat Studio
        </span>
        {onCloseMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onCloseMobile}
            aria-label="Tutup bilah alat kiri"
            className="md:hidden"
          >
            <XIcon aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto p-2.5">
        <section className="space-y-1.5 rounded-xl bg-surface-tray/75 p-2 ring-1 ring-border/60">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Diagram
          </p>
          <div className="space-y-1.5">
            {FLOWCHART_DIAGRAM_PALETTE_ITEMS.map((item) => {
              const isProcess = item.kind === 'process_rect';
              return (
                <Tooltip key={item.kind}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        draggable={!isFlowPlaying}
                        disabled={isFlowPlaying}
                        onDragStart={(e) => handlePaletteDragStart(e, item.kind)}
                        onClick={() => onPaletteAction(item.kind)}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
                          isProcess
                            ? 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90'
                            : 'bg-card text-foreground ring-1 ring-border/75 hover:bg-muted/70',
                        )}
                      />
                    }
                  >
                    <DiagramShapeGlyph kind={item.kind} />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold leading-tight">
                      {item.label}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="right" sideOffset={8}>
                    {item.subtitle}. Klik atau seret ke kanvas.
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFlowPlaying}
            onClick={onOpenNewWorkspace}
            className="w-full justify-start"
          >
            <FilePlus2Icon data-icon="inline-start" aria-hidden="true" />
            Workspace Baru
          </Button>
        </section>

        <section className="space-y-2 rounded-xl bg-surface-tray/75 p-2 ring-1 ring-border/60">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tata Letak
          </p>

          <div
            role="group"
            aria-label="Orientasi tata letak"
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-0.5"
          >
            <button
              type="button"
              disabled={isFlowPlaying}
              aria-pressed={orientation === 'horizontal'}
              onClick={() => onChangeOrientation('horizontal')}
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45',
                orientation === 'horizontal'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
              Horizontal
            </button>
            <button
              type="button"
              disabled={isFlowPlaying}
              aria-pressed={orientation === 'vertical'}
              onClick={() => onChangeOrientation('vertical')}
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45',
                orientation === 'vertical'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <ArrowDownUpIcon className="size-3" aria-hidden="true" />
              Vertikal
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFlowPlaying}
            onClick={onAutoLayout}
            className="w-full justify-start"
          >
            <LayoutGridIcon data-icon="inline-start" aria-hidden="true" />
            Rapikan
          </Button>

          <div className="space-y-1">
            <span className="px-0.5 text-[10px] font-medium text-muted-foreground">
              Gaya Panah
            </span>
            <div
              role="group"
              aria-label="Gaya rute panah"
              className="grid grid-cols-3 gap-1 rounded-lg bg-muted/70 p-0.5"
            >
              {ARROW_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isFlowPlaying}
                  aria-pressed={arrowStyle === opt.value}
                  onClick={() => onChangeArrowStyle(opt.value)}
                  className={cn(
                    'flex h-7 cursor-pointer items-center justify-center rounded-md px-1 text-[10px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45',
                    arrowStyle === opt.value
                      ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-2 rounded-xl bg-surface-tray/75 p-2 ring-1 ring-border/60">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Garis &amp; Animasi
          </p>

          <div
            role="group"
            aria-label="Pola garis panah"
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-0.5"
          >
            <button
              type="button"
              aria-pressed={edgePattern === 'solid'}
              onClick={() => onChangeEdgePattern('solid')}
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors',
                edgePattern === 'solid'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <MinusIcon className="size-3" aria-hidden="true" />
              Solid
            </button>
            <button
              type="button"
              aria-pressed={edgePattern === 'dashed'}
              onClick={() => onChangeEdgePattern('dashed')}
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors',
                edgePattern === 'dashed'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <MoreHorizontalIcon className="size-3" aria-hidden="true" />
              Putus-putus
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-2 ring-1 ring-border/75">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <ActivityIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Hidupkan Animasi
            </span>
            <Switch
              checked={animateEdges}
              onCheckedChange={onToggleAnimateEdges}
              aria-label="Hidupkan animasi garis"
            />
          </div>

          <div className="space-y-1.5 rounded-lg bg-card px-2.5 py-2 ring-1 ring-border/75">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="flowchart-highlight-width-range"
                className="text-[11px] font-medium text-foreground"
              >
                Ketebalan Highlight
              </label>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {highlightWidth} px
              </span>
            </div>
            <input
              id="flowchart-highlight-width-range"
              type="range"
              min={FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MIN_PX}
              max={FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MAX_PX}
              step={FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_STEP_PX}
              value={highlightWidth}
              onChange={(event) => onChangeHighlightWidth(Number(event.target.value))}
              aria-label="Ketebalan highlight panah"
              className="h-1.5 w-full cursor-pointer accent-primary"
            />
          </div>
        </section>

        <section className="space-y-1.5 rounded-xl bg-surface-tray/75 p-2 ring-1 ring-border/60">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Kustomisasi
          </p>
          <Button
            type="button"
            variant={edgeColorsOpen ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={edgeColorsOpen}
            disabled={isFlowPlaying}
            onClick={onToggleEdgeColors}
            className="w-full justify-start"
          >
            <PaletteIcon data-icon="inline-start" aria-hidden="true" />
            Warna Panah
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFlowPlaying}
            onClick={onOpenPuml}
            className="w-full justify-start"
          >
            <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
            Kode PUML
          </Button>
        </section>

        <section className="space-y-2 rounded-xl bg-surface-tray/75 p-2 ring-1 ring-border/60">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tampilan Studio
          </p>

          <div
            role="group"
            aria-label="Mode detail node diagram"
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-0.5"
          >
            <button
              type="button"
              aria-pressed={nodeViewMode === 'standard'}
              onClick={() => onChangeNodeViewMode('standard')}
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center rounded-md text-[11px] font-medium transition-colors',
                nodeViewMode === 'standard'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Standar
            </button>
            <button
              type="button"
              aria-pressed={nodeViewMode === 'simple'}
              onClick={() => onChangeNodeViewMode('simple')}
              title="Teks pertanyaan penuh tanpa nomor atau label (V lalu S)"
              className={cn(
                'flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors',
                nodeViewMode === 'simple'
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/75'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <EyeIcon className="size-3" aria-hidden="true" />
              Simple
            </button>
          </div>

          <Button
            type="button"
            variant={canvasChromeMode === 'clean' ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={canvasChromeMode === 'clean'}
            disabled={isFlowPlaying}
            onClick={onToggleCleanView}
            title="Sembunyikan semua bilah alat dan sisakan kanvas (V lalu C)"
            className="w-full justify-start"
          >
            <Maximize2Icon data-icon="inline-start" aria-hidden="true" />
            Mode Clean
          </Button>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-2 ring-1 ring-border/75">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
              <MapIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              Peta Kanvas
            </span>
            <Switch
              checked={minimapOpen}
              onCheckedChange={onToggleMinimap}
              aria-label="Tampilkan peta kanvas"
            />
          </div>
        </section>
      </div>
    </BentoWorkspaceSidebar>
  );
}
