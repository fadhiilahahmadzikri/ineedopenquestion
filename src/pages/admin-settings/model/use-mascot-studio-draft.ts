'use client';

import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  parseMascotImportPayload,
  sanitizeMascotConfig,
  serializeMascotExportPayload,
} from '@/entities/studio-appearance';
import { DEFAULT_MASCOT_CONFIG, type MascotStudioConfig } from '@/shared/config';
import { broadcastMascotConfigChange, useStudioMascotConfig } from '@/shared/ui/retro-ghost';
import { saveMascotConfigClient } from '../api/mascot-settings.client';

export function useMascotStudioDraft(onSavedAndClose?: () => void) {
  const persistedConfig = useStudioMascotConfig();
  const [draftOverride, setDraftOverride] = useState<MascotStudioConfig | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const draft = draftOverride ?? persistedConfig;

  const isDirty = useMemo(
    () =>
      draftOverride !== null &&
      JSON.stringify(draftOverride) !== JSON.stringify(persistedConfig),
    [draftOverride, persistedConfig],
  );

  const patchConfig = useCallback(
    (partial: Partial<MascotStudioConfig>) => {
      setDraftOverride((prev) => {
        const base = prev ?? persistedConfig;
        return sanitizeMascotConfig({
          ...base,
          ...partial,
          palette: partial.palette ?? base.palette,
        });
      });
    },
    [persistedConfig],
  );

  const revertDraft = useCallback(() => {
    setDraftOverride(null);
  }, []);

  const resetToDefault = useCallback(() => {
    setDraftOverride({
      ...DEFAULT_MASCOT_CONFIG,
      palette: [...DEFAULT_MASCOT_CONFIG.palette],
    });
  }, []);

  const clearDraft = useCallback(() => {
    setDraftOverride(null);
  }, []);

  const exportJson = useCallback(() => {
    const payload = serializeMascotExportPayload(draft);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mascot-studio-${payload.config.emotion}-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Konfigurasi maskot diekspor ke JSON.');
  }, [draft]);

  const importJsonFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseMascotImportPayload(text);
      if (!parsed.ok) {
        toast.error(parsed.error);
        return;
      }
      setDraftOverride(parsed.value);
      toast.success('Konfigurasi JSON berhasil dimuat ke pratinjau studio.');
    } catch {
      toast.error('Tidak dapat membaca file JSON yang dipilih.');
    }
  }, []);

  const saveAndApply = useCallback(async () => {
    setIsSaving(true);
    try {
      const saved = await saveMascotConfigClient(draft);
      broadcastMascotConfigChange(saved.config);
      setDraftOverride(null);
      toast.success('Konfigurasi maskot disimpan ke database dan diterapkan.');
      onSavedAndClose?.();
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : 'Gagal menyimpan konfigurasi maskot ke database.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [draft, onSavedAndClose]);

  return {
    persistedConfig,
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
  };
}
