'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { fetchDitherConfigClient } from '../api/dither-settings.client';
import { useActiveDitherThemeMode } from '../lib/use-active-theme-mode';
import {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  broadcastDitherConfigChange,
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
 * textures with unsaved-draft guard and database persistence.
 */
export function DitherStudioDialog({ open, onOpenChange }: DitherStudioDialogProps) {
  const { config: persistedConfig, persistConfig } = useDashboardDitherConfig();
  const mode = useActiveDitherThemeMode();
  const [draftOverride, setDraftOverride] = useState<DashboardDitherConfig | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void fetchDitherConfigClient()
      .then((snap) => {
        if (!cancelled) {
          broadcastDitherConfigChange(snap.config);
        }
      })
      .catch(() => {
        // Keep SSR snapshot if background refresh fails
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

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

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      await persistConfig(draft);
      setDraftOverride(null);
      setDiscardDialogOpen(false);
      toast.success('Tekstur latar belakang dashboard disimpan ke database.');
      onOpenChange(false);
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : 'Gagal menyimpan tekstur latar belakang ke database.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [draft, persistConfig, onOpenChange]);

  const handleRequestClose = useCallback(() => {
    if (isSaving) return;
    if (isDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    setDraftOverride(null);
    onOpenChange(false);
  }, [isDirty, isSaving, onOpenChange]);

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
          className="h-[96dvh] max-h-none w-[calc(100vw-0.75rem)] max-w-none sm:w-[98vw] sm:max-w-[98vw] xl:max-w-none"
        >
          <DitherStudioWorkspace
            draft={draft}
            initialMode={mode}
            isDirty={isDirty}
            isSaving={isSaving}
            onPatch={handlePatch}
            onRevert={handleRevert}
            onResetDefault={handleResetDefault}
            onSave={() => void handleSave()}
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
