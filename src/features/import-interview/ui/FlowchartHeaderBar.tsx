'use client';

import {
  ActivityIcon,
  ArrowDownUpIcon,
  ArrowLeftRightIcon,
  DownloadIcon,
  FileCode2Icon,
  FilePlus2Icon,
  ImageIcon,
  LayoutGridIcon,
  PaletteIcon,
  PlusIcon,
  SplineIcon,
  XIcon,
} from 'lucide-react';
import type { FlowchartArrowStyle, FlowchartOrientation } from '@/entities/interview';
import { Button } from '@/shared/ui/button';
import { DialogClose, DialogDescription, DialogTitle } from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';

const ARROW_STYLE_LABELS: Record<FlowchartArrowStyle, string> = {
  orthogonal: 'Ortogonal',
  curved: 'Melengkung',
  straight: 'Lurus',
};

const ORIENTATION_LABELS: Record<FlowchartOrientation, string> = {
  horizontal: 'Horizontal',
  vertical: 'Vertikal',
};

interface FlowchartHeaderBarProps {
  orientation: FlowchartOrientation;
  onChangeOrientation: (next: FlowchartOrientation) => void;
  arrowStyle: FlowchartArrowStyle;
  onChangeArrowStyle: (next: FlowchartArrowStyle) => void;
  animatedEdges: boolean;
  onToggleAnimatedEdges: () => void;
  edgeColorsOpen: boolean;
  onToggleEdgeColors: () => void;
  isFlowPlaying: boolean;
  exportingPng: boolean;
  onOpenNewWorkspace: () => void;
  onOpenCreateNode: () => void;
  onOpenPuml: () => void;
  onAutoLayout: () => void;
  onDownloadPng: () => void;
  onDownloadSvg: () => void;
}

/**
 * Top action toolbar for Mode Flowchart exposing visual node creation, blank workspace
 * initialization, orientation switcher, crossing-free rearrange, arrow routing styles,
 * edge colors, PUML sync, image exports, and an inline Close button.
 */
export function FlowchartHeaderBar({
  orientation,
  onChangeOrientation,
  arrowStyle,
  onChangeArrowStyle,
  animatedEdges,
  onToggleAnimatedEdges,
  edgeColorsOpen,
  onToggleEdgeColors,
  isFlowPlaying,
  exportingPng,
  onOpenNewWorkspace,
  onOpenCreateNode,
  onOpenPuml,
  onAutoLayout,
  onDownloadPng,
  onDownloadSvg,
}: FlowchartHeaderBarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/60 px-4 py-3 sm:px-5 md:flex-row md:flex-nowrap md:items-center md:justify-between">
      <div className="min-w-0 flex-1">
        <DialogTitle className="text-base">Mode Flowchart</DialogTitle>
        <DialogDescription className="truncate text-xs">
          Atur alur dan urutan pertanyaan secara visual.
        </DialogDescription>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 md:justify-end">
        <Button
          type="button"
          variant="default"
          size="sm"
          disabled={isFlowPlaying}
          onClick={onOpenCreateNode}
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
          title="Buat workspace flowchart baru"
        >
          <FilePlus2Icon data-icon="inline-start" aria-hidden="true" />
          Workspace Baru
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFlowPlaying}
                aria-label={`Orientasi tata letak: ${ORIENTATION_LABELS[orientation]}`}
              >
                {orientation === 'vertical' ? (
                  <ArrowDownUpIcon data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <ArrowLeftRightIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {ORIENTATION_LABELS[orientation]}
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Orientasi Diagram</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onChangeOrientation('horizontal')}>
                <ArrowLeftRightIcon aria-hidden="true" />
                Horizontal {orientation === 'horizontal' ? '(Aktif)' : ''}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onChangeOrientation('vertical')}>
                <ArrowDownUpIcon aria-hidden="true" />
                Vertikal {orientation === 'vertical' ? '(Aktif)' : ''}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFlowPlaying}
          onClick={onAutoLayout}
        >
          <LayoutGridIcon data-icon="inline-start" aria-hidden="true" />
          Rapikan
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFlowPlaying}
                aria-label={`Gaya panah: ${ARROW_STYLE_LABELS[arrowStyle]}`}
              >
                <SplineIcon data-icon="inline-start" aria-hidden="true" />
                {ARROW_STYLE_LABELS[arrowStyle]}
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Gaya Panah</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onChangeArrowStyle('orthogonal')}>
                Ortogonal {arrowStyle === 'orthogonal' ? '(Aktif)' : ''}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onChangeArrowStyle('curved')}>
                Melengkung {arrowStyle === 'curved' ? '(Aktif)' : ''}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onChangeArrowStyle('straight')}>
                Lurus {arrowStyle === 'straight' ? '(Aktif)' : ''}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          type="button"
          variant={animatedEdges ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={animatedEdges}
          className="min-w-[122px] justify-center"
          onClick={onToggleAnimatedEdges}
        >
          <ActivityIcon data-icon="inline-start" aria-hidden="true" />
          {animatedEdges ? 'Tali: Animasi' : 'Tali: Solid'}
        </Button>

        <Button
          type="button"
          variant={edgeColorsOpen ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={edgeColorsOpen}
          disabled={isFlowPlaying}
          onClick={onToggleEdgeColors}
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
        >
          <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
          Kode PUML
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button type="button" variant="outline" size="sm" disabled={exportingPng}>
                {exportingPng ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                )}
                Unduh
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem disabled={exportingPng} onClick={onDownloadPng}>
              <ImageIcon aria-hidden="true" />
              Unduh PNG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownloadSvg}>
              <DownloadIcon aria-hidden="true" />
              Unduh SVG
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DialogClose
          render={
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Tutup mode flowchart"
            />
          }
        >
          <XIcon aria-hidden="true" />
        </DialogClose>
      </div>
    </div>
  );
}
