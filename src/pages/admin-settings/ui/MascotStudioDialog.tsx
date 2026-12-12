'use client';

import { useCallback, useEffect, useState } from 'react';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { broadcastMascotConfigChange } from '@/shared/ui/retro-ghost';
import { fetchMascotConfigClient } from '../api/mascot-settings.client';
import { useMascotStudioDraft } from '../model/use-mascot-studio-draft';
import { MascotStudioWorkspace } from './MascotStudioWorkspace';

interface MascotStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MascotStudioDialog({ open, onOpenChange }: MascotStudioDialogProps) {
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const handleCloseConfirmed = useCallback(() => {
    setDiscardDialogOpen(false);
    onOpenChange(false);
  }, [onOpenChange]);

  const {
    draft,
    isDirty,
    isSaving,
    patchConfig,
    revertDraft,
    resetToDefault,
    clearDraft,
    exportJson,
    importJsonFile,
    saveAndApply,
  } = useMascotStudioDraft(handleCloseConfirmed);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    void fetchMascotConfigClient()
      .then((snap) => {
        if (!cancelled) {
          broadcastMascotConfigChange(snap.config);
        }
      })
      .catch(() => {
        // Keep hydrated SSR snapshot if background refresh fails
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleRequestClose = useCallback(() => {
    if (isSaving) return;
    if (isDirty) {
      setDiscardDialogOpen(true);
      return;
    }
    clearDraft();
    onOpenChange(false);
  }, [clearDraft, isDirty, isSaving, onOpenChange]);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleRequestClose();
            return;
          }
          clearDraft();
          setDiscardDialogOpen(false);
          onOpenChange(true);
        }}
      >
        <DialogContent
          flush
          showCloseButton={false}
          className="h-[96dvh] max-h-none w-[calc(100vw-0.75rem)] max-w-none sm:w-[98vw] sm:max-w-[98vw] xl:max-w-none"
        >
          <MascotStudioWorkspace
            draft={draft}
            isDirty={isDirty}
            isSaving={isSaving}
            onPatch={patchConfig}
            onRevert={revertDraft}
            onResetDefault={resetToDefault}
            onSave={() => void saveAndApply()}
            onImportJson={(file) => void importJsonFile(file)}
            onExportJson={exportJson}
            onRequestClose={handleRequestClose}
          />
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Buang perubahan maskot yang belum disimpan?"
        description="Perubahan maskot di studio belum disimpan ke database dan belum diterapkan ke aplikasi."
        confirmLabel="Buang & Tutup"
        variant="destructive"
        onConfirm={() => {
          clearDraft();
          handleCloseConfirmed();
        }}
      />
    </>
  );
}
