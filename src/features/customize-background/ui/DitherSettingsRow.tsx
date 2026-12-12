'use client';

import { SlidersHorizontalIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { Switch } from '@/shared/ui/switch';
import { useActiveDitherThemeMode } from '../lib/use-active-theme-mode';
import { useDashboardDitherConfig } from '../model/background-config-storage';
import { DITHER_OKLCH_PALETTES } from '../model/oklch-palettes';
import { getDitherTextureById } from '../model/strategies';
import { DitherStudioDialog } from './DitherStudioDialog';
import { TextureThumbnail } from './TextureThumbnail';

export function DitherSettingsRow() {
  const { config, persistConfig } = useDashboardDitherConfig();
  const mode = useActiveDitherThemeMode();
  const [studioOpen, setStudioOpen] = useState(false);
  const [toggling, setToggling] = useState(false);

  const strategy = getDitherTextureById(config.textureId);
  const colorLabel =
    config.colorSource === 'codebase'
      ? 'Tema Codebase'
      : config.colorSource === 'preset'
        ? (DITHER_OKLCH_PALETTES[config.paletteId]?.name ?? 'Preset OKLCH')
        : `OKLCH (${Math.round(config.customColor.h)} deg)`;

  const handleToggleEnabled = useCallback(
    async (enabled: boolean) => {
      if (toggling) return;
      setToggling(true);
      try {
        await persistConfig({ ...config, enabled });
        toast.success(
          enabled
            ? 'Latar belakang dithering diaktifkan di seluruh akun.'
            : 'Latar belakang dithering dinonaktifkan di seluruh akun.',
        );
      } catch (cause) {
        toast.error(
          cause instanceof Error
            ? cause.message
            : 'Gagal menyimpan status latar belakang dithering.',
        );
      } finally {
        setToggling(false);
      }
    },
    [config, persistConfig, toggling],
  );

  return (
    <>
      <GroupedListItem className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="h-11 w-[72px] shrink-0 overflow-hidden rounded-lg border border-border/75 bg-background shadow-xs">
            <TextureThumbnail
              textureId={config.textureId}
              config={config}
              mode={mode}
              width={72}
              height={44}
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground">Ubah Background Body</p>
              <Badge variant={config.enabled ? 'secondary' : 'outline'}>
                {config.enabled ? 'Aktif' : 'Nonaktif'}
              </Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {config.enabled
                ? `${strategy.name} · ${colorLabel} · Opasitas ${Math.round(config.opacity * 100)}%`
                : 'Gunakan salah satu dari 50 tekstur OKLCH sebagai aksen latar belakang dashboard.'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3">
          <Switch
            id="settings-dither-enabled"
            checked={config.enabled}
            disabled={toggling}
            onCheckedChange={(checked) => void handleToggleEnabled(checked)}
            aria-label="Aktifkan latar belakang dithering dashboard"
          />
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => setStudioOpen(true)}
            className="gap-1.5"
          >
            <SlidersHorizontalIcon className="size-3.5" />
            <span>Buka Studio Tekstur</span>
          </Button>
        </div>
      </GroupedListItem>

      <DitherStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />
    </>
  );
}
