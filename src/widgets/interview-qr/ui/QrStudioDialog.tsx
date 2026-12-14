'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { broadcastQrConfigChange, useStudioQrConfig } from '@/entities/studio-appearance';
import { DEFAULT_QR_STUDIO_CONFIG, type QrStudioConfig } from '@/shared/config';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { fetchQrConfigClient, saveQrConfigClient } from '../api/qr-settings.client';
import { QrStudioWorkspace } from './QrStudioWorkspace';

interface QrStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Fullscreen Bento Studio dialog for customizing consent QR styling, background mode,
 * and brand/mascot center logos with PostgreSQL persistence.
 */
export function QrStudioDialog({ open, onOpenChange }: QrStudioDialogProps) {
  const persistedConfig = useStudioQrConfig();
  const [draftOverride, setDraftOverride] = useState<QrStudioConfig | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void fetchQrConfigClient()
      .then((snap) => {
        if (!cancelled) {
          broadcastQrConfigChange(snap.config);
        }
      })
      .catch(() => {
        // Keep hydrated SSR snapshot if background refresh fails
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
    (partial: Partial<QrStudioConfig>) => {
      setDraftOverride((prev) => {
        const base = prev ?? persistedConfig;
        return {
          ...base,
          ...partial,
          ditherCustomColor: partial.ditherCustomColor ?? base.ditherCustomColor,
        };
      });
    },
    [persistedConfig],
  );

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    try {
      const saved = await saveQrConfigClient(draft);
      broadcastQrConfigChange(saved.config);
      setDraftOverride(null);
      setDiscardDialogOpen(false);
      toast.success('Pengaturan QR konsen disimpan ke database.');
      onOpenChange(false);
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : 'Gagal menyimpan pengaturan QR konsen.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [draft, onOpenChange]);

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
          <QrStudioWorkspace
            draft={draft}
            isDirty={isDirty}
            isSaving={isSaving}
            onPatch={handlePatch}
            onRevert={() => setDraftOverride(null)}
            onResetDefault={() =>
              setDraftOverride({
                ...DEFAULT_QR_STUDIO_CONFIG,
                ditherCustomColor: { ...DEFAULT_QR_STUDIO_CONFIG.ditherCustomColor },
              })
            }
            onSave={() => void handleSave()}
            onRequestClose={handleRequestClose}
          />
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Buang perubahan tampilan QR?"
        description="Pengaturan poster QR yang sedang diubah belum disimpan ke database."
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
