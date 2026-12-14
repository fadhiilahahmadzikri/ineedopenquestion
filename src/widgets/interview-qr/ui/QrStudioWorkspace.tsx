'use client';

import { useMemo, useState } from 'react';
import {
  CheckIcon,
  PanelLeftIcon,
  PanelRightIcon,
  RotateCcwIcon,
  Undo2Icon,
  XIcon,
} from 'lucide-react';
import {
  oklchToHex,
  resolveDitherThemeTokens,
  useDashboardDitherConfig,
} from '@/features/customize-background';
import { QR_STUDIO_LIMITS, type QrStudioConfig } from '@/shared/config';
import { evaluateQrScanContrast } from '@/shared/ui/styled-qr';
import { BentoWorkspaceCanvas, BentoWorkspaceShell } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { resolveEffectiveQrDitherConfig } from '../lib/resolve-qr-backdrop';
import { InterviewQrPosterCard } from './InterviewQrPosterCard';
import { QrStudioControlsSidebar } from './QrStudioControlsSidebar';
import { QrStudioPresetsSidebar } from './QrStudioPresetsSidebar';

interface QrStudioWorkspaceProps {
  draft: QrStudioConfig;
  isDirty: boolean;
  isSaving: boolean;
  onPatch: (partial: Partial<QrStudioConfig>) => void;
  onRevert: () => void;
  onResetDefault: () => void;
  onSave: () => void;
  onRequestClose: () => void;
}

export function QrStudioWorkspace({
  draft,
  isDirty,
  isSaving,
  onPatch,
  onRevert,
  onResetDefault,
  onSave,
  onRequestClose,
}: QrStudioWorkspaceProps) {
  const { config: dashboardDither } = useDashboardDitherConfig();
  const [presetsOpen, setPresetsOpen] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);

  const contrast = useMemo(() => {
    if (draft.backgroundType === 'flame_fluid') {
      return evaluateQrScanContrast(draft, [
        QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX,
        QR_STUDIO_LIMITS.FLAME_FLUID_GLOW_SAMPLE_HEX,
      ]);
    }
    const effective = resolveEffectiveQrDitherConfig(draft, dashboardDither);
    const tokens = resolveDitherThemeTokens(effective, 'dark');
    return evaluateQrScanContrast(draft, [oklchToHex(tokens.bg), oklchToHex(tokens.inkHigh)]);
  }, [dashboardDither, draft]);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setPresetsOpen((prev) => !prev)}
            aria-label="Toggle panel preset QR"
          >
            <PanelLeftIcon className="size-4" aria-hidden="true" />
          </Button>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Studio Tampilan QR Konsen</h2>
            <p className="text-[11px] text-muted-foreground">
              Konfigurasi global poster QR untuk seluruh link wawancara
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setControlsOpen((prev) => !prev)}
            aria-label="Toggle panel kontrol QR"
          >
            <PanelRightIcon className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onRequestClose}
            aria-label="Tutup Studio QR"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <BentoWorkspaceShell className="rounded-none border-0">
        <QrStudioPresetsSidebar open={presetsOpen} draft={draft} onApplyPreset={onPatch} />

        <BentoWorkspaceCanvas className="items-center justify-center overflow-y-auto p-4 sm:p-6">
          <div className="w-full max-w-[340px]">
            <InterviewQrPosterCard
              variant="preview"
              interviewTitle="Survei Pengalaman Pasien Rawat Jalan"
              slug="contoh-wawancara"
              qrConfig={draft}
              dashboardDitherConfig={dashboardDither}
            />
          </div>
        </BentoWorkspaceCanvas>

        <QrStudioControlsSidebar
          open={controlsOpen}
          draft={draft}
          contrast={contrast}
          onPatch={onPatch}
        />
      </BentoWorkspaceShell>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-card px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isDirty || isSaving}
            onClick={onRevert}
          >
            <Undo2Icon data-icon="inline-start" aria-hidden="true" />
            Urungkan
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={isSaving} onClick={onResetDefault}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            Bawaan
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={isSaving} onClick={onRequestClose}>
            Tutup
          </Button>
          <Button type="button" size="sm" disabled={isSaving} onClick={onSave}>
            {isSaving ? (
              <Spinner className="size-3.5" />
            ) : (
              <CheckIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Simpan &amp; Terapkan
          </Button>
        </div>
      </div>
    </div>
  );
}
