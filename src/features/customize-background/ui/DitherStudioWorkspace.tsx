'use client';

import {
  ActivityIcon,
  CheckIcon,
  LayersIcon,
  Loader2Icon,
  RotateCcwIcon,
  Undo2Icon,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { BentoWorkspaceCanvas, BentoWorkspaceShell } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { KpiStatTile } from '@/shared/ui/kpi-stat-tile';
import { exportDitherPresetJson, exportDitherTexturePng } from '../lib/export-dither';
import { oklchToCss, resolveDitherThemeTokens } from '../model/oklch-palettes';
import { getDitherTextureById } from '../model/strategies';
import type {
  DashboardDitherConfig,
  DitherRenderMetrics,
  DitherThemeMode,
} from '../model/types';
import { DitherBackground } from './DitherBackground';
import { DitherStudioControlsSidebar } from './DitherStudioControlsSidebar';
import { DitherStudioGallerySidebar } from './DitherStudioGallerySidebar';
import { DitherStudioHeaderBar } from './DitherStudioHeaderBar';

interface DitherStudioWorkspaceProps {
  draft: DashboardDitherConfig;
  initialMode: DitherThemeMode;
  isDirty: boolean;
  isSaving?: boolean;
  onPatch: (partial: Partial<DashboardDitherConfig>) => void;
  onRevert: () => void;
  onResetDefault: () => void;
  onSave: () => void;
  onRequestClose: () => void;
}

export function DitherStudioWorkspace({
  draft,
  initialMode,
  isDirty,
  isSaving = false,
  onPatch,
  onRevert,
  onResetDefault,
  onSave,
  onRequestClose,
}: DitherStudioWorkspaceProps) {
  const [galleryOpen, setGalleryOpen] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [showMockup, setShowMockup] = useState(true);
  const [previewMode, setPreviewMode] = useState<DitherThemeMode>(initialMode);
  const [metrics, setMetrics] = useState<DitherRenderMetrics | null>(null);

  const strategy = getDitherTextureById(draft.textureId);
  const tokens = resolveDitherThemeTokens(draft, previewMode);

  const handleExportPng = useCallback(async () => {
    const ok = await exportDitherTexturePng(1440, 900, draft, previewMode);
    if (ok) {
      toast.success('Tekstur PNG berhasil diunduh.');
    } else {
      toast.error('Gagal merender file PNG di browser ini.');
    }
  }, [draft, previewMode]);

  const handleExportJson = useCallback(() => {
    exportDitherPresetJson(draft, previewMode);
    toast.success('Preset konfigurasi OKLCH JSON berhasil diunduh.');
  }, [draft, previewMode]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-card">
      <DitherStudioHeaderBar
        textureName={strategy.name}
        galleryOpen={galleryOpen}
        controlsOpen={controlsOpen}
        showMockup={showMockup}
        previewMode={previewMode}
        onToggleGallery={() => setGalleryOpen((prev) => !prev)}
        onToggleControls={() => setControlsOpen((prev) => !prev)}
        onToggleMockup={() => setShowMockup((prev) => !prev)}
        onTogglePreviewMode={() => setPreviewMode((m) => (m === 'dark' ? 'light' : 'dark'))}
        onExportPng={() => void handleExportPng()}
        onExportJson={handleExportJson}
        onRequestClose={onRequestClose}
      />

      <BentoWorkspaceShell className="rounded-none border-0">
        <DitherStudioGallerySidebar
          open={galleryOpen}
          config={draft}
          mode={previewMode}
          onSelectTexture={(textureId) => onPatch({ textureId })}
        />

        <BentoWorkspaceCanvas
          className="flex items-center justify-center p-4 sm:p-8"
          style={{ backgroundColor: oklchToCss(tokens.bg) }}
        >
          <DitherBackground
            config={draft}
            mode={previewMode}
            transparentBackground={false}
            onRenderMetrics={setMetrics}
            className="absolute inset-0 z-0"
          />

          {!draft.enabled && (
            <div className="relative z-10 rounded-xl border border-amber-500/35 bg-card/90 px-4 py-2 text-xs text-foreground shadow-md backdrop-blur-md">
              Pratinjau studio aktif. Aktifkan sakelar di panel kanan untuk menampilkan di body dashboard.
            </div>
          )}

          {showMockup && draft.enabled && (
            <div
              className={cn(
                'relative z-10 w-full max-w-lg rounded-2xl border p-4 shadow-xl backdrop-blur-md transition-colors',
                previewMode === 'dark'
                  ? 'border-white/12 bg-zinc-950/75 text-zinc-100'
                  : 'border-zinc-900/12 bg-white/80 text-zinc-900',
              )}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">Simulasi Konten Dashboard</p>
                  <p className="text-[11px] opacity-70">{strategy.description}</p>
                </div>
                <Badge variant="outline" className="shrink-0 text-[10px]">
                  {draft.colorSource === 'codebase' ? 'Tema Codebase' : 'OKLCH'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <KpiStatTile
                  label="Pola Aktif"
                  value={strategy.name}
                  icon={<LayersIcon className="size-4" />}
                />
                <KpiStatTile
                  label="Opasitas & Glif"
                  value={`${Math.round(draft.opacity * 100)}% · ${
                    draft.shapeOverride === 'auto' ? strategy.shape : draft.shapeOverride
                  }`}
                  icon={<ActivityIcon className="size-4" />}
                />
              </div>
            </div>
          )}

          {metrics && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-2 rounded-lg border border-border/65 bg-card/85 px-2.5 py-1 font-mono text-[10px] text-muted-foreground backdrop-blur-md sm:flex">
              <span>
                {metrics.cols}×{metrics.rows} sel
              </span>
              <span>·</span>
              <span>{metrics.computeMs} ms</span>
            </div>
          )}

          <div className="absolute right-3 bottom-3 z-20 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border/75 bg-card/90 p-1.5 shadow-lg backdrop-blur-md">
            <Badge
              variant={isDirty ? 'secondary' : 'outline'}
              className="hidden text-[11px] sm:inline-flex"
            >
              {isDirty ? 'Belum disimpan' : 'Tersimpan'}
            </Badge>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isSaving}
              onClick={onResetDefault}
              className="gap-1.5 text-xs"
            >
              <RotateCcwIcon className="size-3.5" />
              <span className="hidden sm:inline">Default</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!isDirty || isSaving}
              onClick={onRevert}
              className="gap-1.5 text-xs"
            >
              <Undo2Icon className="size-3.5" />
              <span>Urungkan</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={isSaving}
              onClick={onSave}
              className="gap-1.5 text-xs"
            >
              {isSaving ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckIcon className="size-3.5" />
              )}
              <span>Simpan & Terapkan</span>
            </Button>
          </div>
        </BentoWorkspaceCanvas>

        <DitherStudioControlsSidebar
          open={controlsOpen}
          config={draft}
          mode={previewMode}
          onPatch={onPatch}
        />
      </BentoWorkspaceShell>
    </div>
  );
}
