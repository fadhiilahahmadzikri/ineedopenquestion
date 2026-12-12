'use client';

import {
  DownloadIcon,
  FileCode2Icon,
  ImageIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  PanelRightCloseIcon,
  PanelRightIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';
import { APP_HOTKEYS } from '@/shared/hotkeys';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { DialogClose, DialogDescription, DialogTitle } from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { ShortcutHint } from '@/shared/ui/shortcut-hint';
import { Spinner } from '@/shared/ui/spinner';

interface FlowchartHeaderBarProps {
  toolsOpen: boolean;
  onToggleTools: () => void;
  historySidebarOpen: boolean;
  onToggleHistorySidebar: () => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  isFlowPlaying: boolean;
  isFlowPaused?: boolean;
  onToggleFlowIt: () => void;
  onStopFlowIt: () => void;
  exportingPng: boolean;
  onDownloadPng: () => Promise<void> | void;
  onDownloadSvg: () => void;
  onDownloadPuml: () => void;
}

/**
 * Uncrowded Mode Flowchart modal header hosting title/subtitle on the left and clean
 * search trigger, panel toggles, image export dropdown, and inline Close button on the right.
 */
export function FlowchartHeaderBar({
  toolsOpen,
  onToggleTools,
  historySidebarOpen,
  onToggleHistorySidebar,
  searchOpen,
  onToggleSearch,
  isFlowPlaying,
  isFlowPaused = false,
  onToggleFlowIt,
  onStopFlowIt,
  exportingPng,
  onDownloadPng,
  onDownloadSvg,
  onDownloadPuml,
}: FlowchartHeaderBarProps) {
  const isFlowActive = isFlowPlaying || isFlowPaused;
  return (
    <div className="flex flex-col gap-2 border-b border-border/60 px-4 py-2.5 sm:px-5 md:flex-row md:flex-nowrap md:items-center md:justify-between">
      <div className="min-w-0 flex-1">
        <DialogTitle className="text-base">Mode Flowchart</DialogTitle>
        <DialogDescription className="truncate text-xs">
          Atur alur dan urutan pertanyaan secara visual.
        </DialogDescription>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 md:justify-end">
        <Button
          type="button"
          data-slot="flowchart-search-trigger"
          variant={searchOpen ? 'secondary' : 'outline'}
          size="sm"
          disabled={isFlowActive}
          aria-pressed={searchOpen}
          onClick={onToggleSearch}
          aria-label="Cari pertanyaan di flowchart"
          title="Cari item pertanyaan (Ctrl+F atau /)"
        >
          <SearchIcon data-icon="inline-start" className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Cari</span>
          <ShortcutHint hotkey={APP_HOTKEYS['flowchart.search']} revealOnMod />
        </Button>
        <Button
          type="button"
          variant={isFlowPaused ? 'default' : isFlowPlaying ? 'secondary' : 'outline'}
          size="sm"
          onClick={onToggleFlowIt}
          aria-pressed={isFlowPlaying}
          aria-label={
            isFlowPlaying
              ? 'Jeda Flow It dari navbar'
              : isFlowPaused
                ? 'Lanjutkan Flow It dari navbar'
                : 'Putar Flow It dari navbar'
          }
          title={
            isFlowPlaying
              ? 'Jeda simulasi alur (Flow It)'
              : isFlowPaused
                ? 'Lanjutkan simulasi alur dari titik terakhir'
                : 'Putar simulasi alur (Flow It)'
          }
        >
          {isFlowPlaying ? (
            <PauseIcon data-icon="inline-start" className="size-3 fill-current" aria-hidden="true" />
          ) : (
            <PlayIcon data-icon="inline-start" className="size-3 fill-current" aria-hidden="true" />
          )}
          {isFlowPlaying ? 'Jeda' : isFlowPaused ? 'Lanjutkan' : 'Putar'}
        </Button>
        {isFlowActive ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onStopFlowIt}
            aria-label="Hentikan Flow It dari navbar"
            title="Hentikan dan ulang simulasi alur"
          >
            <SquareIcon data-icon="inline-start" className="size-3 fill-current" aria-hidden="true" />
            Hentikan
          </Button>
        ) : null}

        <ActionIconButton
          label={toolsOpen ? 'Sembunyikan bilah alat kiri' : 'Tampilkan bilah alat kiri'}
          variant={toolsOpen ? 'secondary' : 'outline'}
          size="icon-sm"
          aria-pressed={toolsOpen}
          onClick={onToggleTools}
          icon={
            toolsOpen ? (
              <PanelLeftCloseIcon aria-hidden="true" />
            ) : (
              <PanelLeftIcon aria-hidden="true" />
            )
          }
        />

        <ActionIconButton
          label={historySidebarOpen ? 'Tutup sidebar riwayat kanan' : 'Buka sidebar riwayat kanan'}
          variant={historySidebarOpen ? 'secondary' : 'outline'}
          size="icon-sm"
          aria-pressed={historySidebarOpen}
          onClick={onToggleHistorySidebar}
          icon={
            historySidebarOpen ? (
              <PanelRightCloseIcon aria-hidden="true" />
            ) : (
              <PanelRightIcon aria-hidden="true" />
            )
          }
        />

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
            <DropdownMenuItem
              disabled={exportingPng}
              icon={<ImageIcon aria-hidden="true" />}
              onAsyncClick={onDownloadPng}
            >
              Unduh PNG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownloadSvg}>
              <DownloadIcon aria-hidden="true" />
              Unduh SVG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDownloadPuml}>
              <FileCode2Icon aria-hidden="true" />
              Unduh PUML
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
