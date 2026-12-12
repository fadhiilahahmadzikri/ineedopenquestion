'use client';

import {
  DownloadIcon,
  GhostIcon,
  PanelLeftIcon,
  SlidersHorizontalIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';
import { useRef } from 'react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DialogDescription, DialogTitle } from '@/shared/ui/dialog';

interface MascotStudioHeaderBarProps {
  presetsOpen: boolean;
  controlsOpen: boolean;
  emotionLabel: string;
  visemeLabel: string;
  onTogglePresets: () => void;
  onToggleControls: () => void;
  onImportJson: (file: File) => void;
  onExportJson: () => void;
  onRequestClose: () => void;
}

export function MascotStudioHeaderBar({
  presetsOpen,
  controlsOpen,
  emotionLabel,
  visemeLabel,
  onTogglePresets,
  onToggleControls,
  onImportJson,
  onExportJson,
  onRequestClose,
}: MascotStudioHeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/95 px-3 py-2 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2">
        <ActionIconButton
          label={presetsOpen ? 'Tutup preset maskot' : 'Buka preset maskot'}
          variant={presetsOpen ? 'secondary' : 'ghost'}
          icon={<PanelLeftIcon className="size-4" />}
          onClick={onTogglePresets}
        />

        <span
          aria-hidden="true"
          className="hidden size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/60 text-foreground sm:inline-flex"
        >
          <GhostIcon className="size-3.5" />
        </span>

        <div className="min-w-0">
          <DialogTitle className="truncate text-sm font-semibold text-foreground">
            Studio Maskot Retro
          </DialogTitle>
          <DialogDescription className="sr-only">
            Atur warna, ekspresi, mata, pose tangan, aura, dan fisika maskot untuk seluruh halaman aplikasi.
          </DialogDescription>
        </div>

        <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
          {emotionLabel}
        </Badge>
        <Badge variant="outline" className="hidden shrink-0 font-mono text-[10px] md:inline-flex">
          Viseme: {visemeLabel}
        </Badge>
      </div>

      <div className="flex items-center gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="Impor konfigurasi JSON maskot"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImportJson(file);
            event.target.value = '';
          }}
          className="sr-only"
        />

        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => fileInputRef.current?.click()}
          className="gap-1.5 text-xs"
        >
          <UploadIcon className="size-3.5" />
          <span className="hidden sm:inline">Impor JSON</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onExportJson}
          className="gap-1.5 text-xs"
        >
          <DownloadIcon className="size-3.5" />
          <span className="hidden sm:inline">Ekspor JSON</span>
        </Button>

        <ActionIconButton
          label={controlsOpen ? 'Tutup panel kontrol' : 'Buka panel kontrol'}
          variant={controlsOpen ? 'secondary' : 'ghost'}
          icon={<SlidersHorizontalIcon className="size-4" />}
          onClick={onToggleControls}
        />

        <ActionIconButton
          label="Tutup studio maskot"
          variant="ghost"
          icon={<XIcon className="size-4" />}
          onClick={onRequestClose}
        />
      </div>
    </header>
  );
}
