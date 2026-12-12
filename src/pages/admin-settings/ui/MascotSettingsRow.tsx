'use client';

import { SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { MASCOT_EMOTION_OPTIONS, MASCOT_EYE_STYLE_OPTIONS } from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { RetroGhostMiniAvatar, useStudioMascotConfig } from '@/shared/ui/retro-ghost';
import { MascotStudioDialog } from './MascotStudioDialog';

export function MascotSettingsRow() {
  const config = useStudioMascotConfig();
  const [studioOpen, setStudioOpen] = useState(false);

  const emotionLabel =
    MASCOT_EMOTION_OPTIONS.find((item) => item.id === config.emotion)?.label ?? 'Auto';
  const eyeLabel =
    MASCOT_EYE_STYLE_OPTIONS.find((item) => item.id === config.eyeStyle)?.label ?? 'Auto';

  return (
    <>
      <GroupedListItem className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div
            className="flex h-11 w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/75 shadow-xs"
            style={{ backgroundColor: config.previewBgColor }}
          >
            <RetroGhostMiniAvatar color={config.color} className="size-10" />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground">Kustomisasi Maskot Retro</p>
              <Badge variant="secondary">{emotionLabel}</Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {`Warna ${config.color} · Mata ${eyeLabel} · Aura ${config.auraColor}`}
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
            <SparklesIcon className="size-3.5" />
            <span>Buka Studio Maskot</span>
          </Button>
        </div>
      </GroupedListItem>

      <MascotStudioDialog open={studioOpen} onOpenChange={setStudioOpen} />
    </>
  );
}
