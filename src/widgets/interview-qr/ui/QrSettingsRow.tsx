'use client';

import { QrCodeIcon } from 'lucide-react';
import { useState } from 'react';
import { useStudioQrConfig } from '@/entities/studio-appearance';
import { StyledQrCode } from '@/shared/ui/styled-qr';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { QrStudioDialog } from './QrStudioDialog';

export function QrSettingsRow() {
  const config = useStudioQrConfig();
  const [studioOpen, setStudioOpen] = useState(false);

  const backdropLabel =
    config.backgroundType === 'flame_fluid' ? 'Flame Fluid' : 'Dithering OKLCH';
  const dotLabel =
    config.dotStyle === 'dots' ? 'Titik Bulat' : config.dotStyle === 'rounded' ? 'Halus' : 'Kotak';
  const logoLabel =
    config.logoMode === 'brand'
      ? 'Logo Brand'
      : config.logoMode === 'mascot'
        ? 'Logo Maskot'
        : 'Tanpa Logo';

  return (
    <>
      <GroupedListItem className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative flex h-11 w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-[#060911] p-1.5 shadow-xs">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-blue-600/35 via-transparent to-transparent"
            />
            <StyledQrCode value="https://openquestion.my.id" config={config} className="size-9" />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground">Kustomisasi QR Konsen</p>
              <Badge variant="secondary">{backdropLabel}</Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {`${dotLabel} · ${logoLabel} · Maskot atas ${config.showMascot ? 'aktif' : 'nonaktif'}`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => setStudioOpen(true)}
            className="gap-1.5"
          >
            <QrCodeIcon className="size-3.5" />
            <span>Buka Studio QR</span>
          </Button>
        </div>
      </GroupedListItem>

      <QrStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />
    </>
  );
}
