'use client';

import { SlidersHorizontalIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  GroupedList,
  GroupedListItem,
  GroupedSection,
} from '@/shared/ui/grouped-list';
import { Switch } from '@/shared/ui/switch';
import { useActiveDitherThemeMode } from '../lib/use-active-theme-mode';
import { useDashboardDitherConfig } from '../model/background-config-storage';
import { DITHER_OKLCH_PALETTES } from '../model/oklch-palettes';
import { getDitherTextureById } from '../model/strategies';
import { DitherStudioDialog } from './DitherStudioDialog';
import { TextureThumbnail } from './TextureThumbnail';

/**
 * Primary dashboard customization console housing the "Ubah Background Body"
 * setting row and triggering the Flowchart-style Bento OKLCH Dither Studio.
 */
export function AdminSettingsConsole() {
  const { config, saveConfig } = useDashboardDitherConfig();
  const mode = useActiveDitherThemeMode();
  const [studioOpen, setStudioOpen] = useState(false);

  const strategy = getDitherTextureById(config.textureId);
  const colorLabel =
    config.colorSource === 'codebase'
      ? 'Tema Codebase'
      : config.colorSource === 'preset'
        ? (DITHER_OKLCH_PALETTES[config.paletteId]?.name ?? 'Preset OKLCH')
        : `OKLCH (${Math.round(config.customColor.h)} deg)`;

  const handleToggleEnabled = useCallback(
    (enabled: boolean) => {
      saveConfig({ ...config, enabled });
      toast.success(
        enabled
          ? 'Latar belakang dithering diaktifkan pada dashboard.'
          : 'Latar belakang dithering dinonaktifkan.',
      );
    },
    [config, saveConfig],
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Pengaturan</h1>
        <p className="text-sm text-muted-foreground">
          Sesuaikan tampilan area kerja dashboard Admin secara lokal dan instan di browser ini.
        </p>
      </div>

      <GroupedSection
        title="Tampilan"
        description="Konfigurasikan latar belakang pola OKLCH dithering untuk konten utama seluruh dashboard."
      >
        <GroupedList>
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
                onCheckedChange={handleToggleEnabled}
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
        </GroupedList>
      </GroupedSection>

      <DitherStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />
    </div>
  );
}
