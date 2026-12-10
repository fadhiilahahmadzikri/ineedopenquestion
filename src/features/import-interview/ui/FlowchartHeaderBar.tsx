'use client';

import {
  ActivityIcon,
  DownloadIcon,
  FileCode2Icon,
  ImageIcon,
  LayoutGridIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { DialogClose, DialogDescription, DialogTitle } from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';

interface FlowchartHeaderBarProps {
  animatedEdges: boolean;
  onToggleAnimatedEdges: () => void;
  isFlowPlaying: boolean;
  exportingPng: boolean;
  onOpenPuml: () => void;
  onAutoLayout: () => void;
  onDownloadPng: () => void;
  onDownloadSvg: () => void;
}

/**
 * Top action header for Mode Flowchart with inline Close trigger beside Download
 * to avoid overlapping the action buttons.
 */
export function FlowchartHeaderBar({
  animatedEdges,
  onToggleAnimatedEdges,
  isFlowPlaying,
  exportingPng,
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

      <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-nowrap">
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
          variant="outline"
          size="sm"
          disabled={isFlowPlaying}
          onClick={onOpenPuml}
        >
          <FileCode2Icon data-icon="inline-start" aria-hidden="true" />
          Kode PUML
        </Button>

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
