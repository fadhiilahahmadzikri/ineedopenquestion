'use client';

import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { useActiveDitherThemeMode } from '../lib/use-active-theme-mode';
import {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  useDashboardDitherConfig,
} from '../model/background-config-storage';
import type { DashboardDitherConfig } from '../model/types';
import { DitherStudioWorkspace } from './DitherStudioWorkspace';

interface DitherStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Fullscreen Bento Studio modal for selecting and tuning all 50 OKLCH dithering
 * textures with unsaved-draft guard and instant `localStorage` persistence.
 */
export function DitherStudioDialog({ open, onOpenChange }: DitherStudioDialogProps) {
  const { config: persistedConfig, saveConfig } = useDashboardDitherConfig();
  const mode = useActiveDitherThemeMode();
  const [draftOverride, setDraftOverride] = useState<DashboardDitherConfig | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const draft = draftOverride ?? persistedConfig;

  const isDirty = useMemo(
    () =>
      draftOverride !== null &&
      JSON.stringify(draftOverride) !== JSON.stringify(persistedConfig),
    [draftOverride, persistedConfig],
  );

  const handlePatch = useCallback(
    (partial: Partial<DashboardDitherConfig>) => {
      setDraftOverride((prev) => {
        const base = prev ?? persistedConfig;
        return {
          ...base,
          ...partial,
          customColor: partial.customColor ?? base.customColor,
        };
      });
    },
    [persistedConfig],
  );

  const handleRevert = useCallback(() => {
    setDraftOverride(null);
  }, []);

  const handleResetDefault = useCallback(() => {
    setDraftOverride({
      ...DEFAULT_DASHBOARD_DITHER_CONFIG,
      customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor },
    });
  }, []);

  const handleSave = useCallback(() => {
    saveConfig(draft);
    setDraftOverride(null);
    setDiscardDialogOpen(false);
    toast.success('Tekstur latar belakang dashboard berhasil disimpan.');
    onOpenChange(false);
  }, [draft, saveConfig, onOpenChange]);

  const handleRequestClose = useCallback(() => {
    if (isDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    setDraftOverride(null);
    onOpenChange(false);
  }, [isDirty, onOpenChange]);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleRequestClose();
            return;
          }
          setDraftOverride(null);
          setDiscardDialogOpen(false);
          onOpenChange(true);
        }}
      >
        <DialogContent
          flush
          showCloseButton={false}
          className="h-[90dvh] max-h-[920px] w-[96vw] max-w-[1440px] sm:max-w-[96vw] xl:max-w-[1440px]"
        >
          <DitherStudioWorkspace
            draft={draft}
            initialMode={mode}
            isDirty={isDirty}
            onPatch={handlePatch}
            onRevert={handleRevert}
            onResetDefault={handleResetDefault}
            onSave={handleSave}
            onRequestClose={handleRequestClose}
          />
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Buang perubahan yang belum disimpan?"
        description="Pengaturan tekstur yang sedang Anda ubah di studio belum diterapkan ke dashboard."
        confirmLabel="Buang & Tutup"
        variant="destructive"
        onConfirm={() => {
          setDraftOverride(null);
          setDiscardDialogOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
