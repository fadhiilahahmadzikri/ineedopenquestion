'use client';

import {
  ActivityIcon,
  ArrowDownUpIcon,
  ArrowLeftRightIcon,
  FileCode2Icon,
  FilePlus2Icon,
  LayoutGridIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PaletteIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';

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
  edgeColorsOpen: boolean;
  onToggleEdgeColors: () => void;
  isFlowPlaying: boolean;
  onOpenNewWorkspace: () => void;
  onSpawnEmptyNode: () => void;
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
  edgeColorsOpen,
  onToggleEdgeColors,
  isFlowPlaying,
  onOpenNewWorkspace,
  onSpawnEmptyNode,
  onAutoLayout,
  onOpenPuml,
}: FlowchartToolSidebarProps) {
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
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isFlowPlaying}
            onClick={onSpawnEmptyNode}
            className="w-full justify-start"
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tambah Node
          </Button>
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
      </div>
    </BentoWorkspaceSidebar>
  );
}
