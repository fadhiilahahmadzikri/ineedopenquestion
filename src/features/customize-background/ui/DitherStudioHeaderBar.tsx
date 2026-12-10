'use client';

import {
  EyeIcon,
  FileCodeIcon,
  ImageDownIcon,
  MoonIcon,
  PanelLeftIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SunIcon,
  XIcon,
} from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DialogDescription, DialogTitle } from '@/shared/ui/dialog';
import type { DitherThemeMode } from '../model/types';

interface DitherStudioHeaderBarProps {
  textureName: string;
  galleryOpen: boolean;
  controlsOpen: boolean;
  showMockup: boolean;
  previewMode: DitherThemeMode;
  onToggleGallery: () => void;
  onToggleControls: () => void;
  onToggleMockup: () => void;
  onTogglePreviewMode: () => void;
  onExportPng: () => void;
  onExportJson: () => void;
  onRequestClose: () => void;
}

export function DitherStudioHeaderBar({
  textureName,
  galleryOpen,
  controlsOpen,
  showMockup,
  previewMode,
  onToggleGallery,
  onToggleControls,
  onToggleMockup,
  onTogglePreviewMode,
  onExportPng,
  onExportJson,
  onRequestClose,
}: DitherStudioHeaderBarProps) {
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/75 bg-card/95 px-3 py-2 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-2">
        <ActionIconButton
          label={galleryOpen ? 'Tutup galeri tekstur' : 'Buka galeri tekstur'}
          variant={galleryOpen ? 'secondary' : 'ghost'}
          icon={<PanelLeftIcon className="size-4" />}
          onClick={onToggleGallery}
        />

        <span
          aria-hidden="true"
          className="hidden size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/60 text-foreground sm:inline-flex"
        >
          <SparklesIcon className="size-3.5" />
        </span>

        <div className="min-w-0">
          <DialogTitle className="truncate text-sm font-semibold text-foreground">
            Studio Tekstur Latar Belakang
          </DialogTitle>
          <DialogDescription className="sr-only">
            Pilih salah satu dari 50 pola dithering OKLCH dan sesuaikan parameter visual untuk body dashboard.
          </DialogDescription>
        </div>

        <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
          {textureName}
        </Badge>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={showMockup ? 'secondary' : 'ghost'}
          onClick={onToggleMockup}
          className="gap-1.5 text-xs"
        >
          <EyeIcon className="size-3.5" />
          <span className="hidden md:inline">Pratinjau Konten</span>
        </Button>

        <ActionIconButton
          label={previewMode === 'dark' ? 'Pratinjau tema terang' : 'Pratinjau tema gelap'}
          icon={
            previewMode === 'dark' ? (
              <SunIcon className="size-4" />
            ) : (
              <MoonIcon className="size-4" />
            )
          }
          onClick={onTogglePreviewMode}
        />

        <ActionIconButton
          label="Unduh tekstur sebagai PNG"
          icon={<ImageDownIcon className="size-4" />}
          onClick={onExportPng}
        />

        <ActionIconButton
          label="Ekspor preset OKLCH JSON"
          icon={<FileCodeIcon className="size-4" />}
          onClick={onExportJson}
        />

        <ActionIconButton
          label={controlsOpen ? 'Tutup panel parameter' : 'Buka panel parameter'}
          variant={controlsOpen ? 'secondary' : 'ghost'}
          icon={<SlidersHorizontalIcon className="size-4" />}
          onClick={onToggleControls}
        />

        <ActionIconButton
          label="Tutup studio"
          icon={<XIcon className="size-4" />}
          onClick={onRequestClose}
        />
      </div>
    </header>
  );
}
