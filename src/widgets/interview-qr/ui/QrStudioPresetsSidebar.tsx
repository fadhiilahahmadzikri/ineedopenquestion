'use client';

import { SparklesIcon } from 'lucide-react';
import { QR_STUDIO_PRESETS, type QrStudioConfig } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';

interface QrStudioPresetsSidebarProps {
  open: boolean;
  draft: QrStudioConfig;
  onApplyPreset: (patch: Partial<QrStudioConfig>) => void;
}

export function QrStudioPresetsSidebar({
  open,
  draft,
  onApplyPreset,
}: QrStudioPresetsSidebarProps) {
  return (
    <BentoWorkspaceSidebar open={open} side="left" widthClassName="md:w-64">
      <div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <SparklesIcon className="size-3.5" aria-hidden="true" />
          Preset QR
        </span>
        <Badge variant="outline" className="text-[10px]">
          {QR_STUDIO_PRESETS.length} gaya
        </Badge>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {QR_STUDIO_PRESETS.map((preset) => {
          const isMatch =
            preset.patch.backgroundType === draft.backgroundType &&
            preset.patch.dotColor === draft.dotColor &&
            preset.patch.dotStyle === draft.dotStyle &&
            (preset.patch.ditherPaletteId === undefined ||
              preset.patch.ditherPaletteId === draft.ditherPaletteId);

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.patch)}
              className={cn(
                'min-h-11 w-full cursor-pointer rounded-xl border p-2.5 text-left transition-colors',
                isMatch
                  ? 'border-primary bg-primary/10 ring-1 ring-primary'
                  : 'border-border/70 bg-muted/20 hover:bg-muted/45',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{preset.label}</span>
                <span className="flex items-center gap-1">
                  <span
                    className="size-3 rounded-full border border-white/25"
                    style={{ backgroundColor: preset.patch.dotColor ?? draft.dotColor }}
                    aria-hidden="true"
                  />
                  {preset.patch.dotGradientEnd ? (
                    <span
                      className="size-3 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.patch.dotGradientEnd }}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                {preset.description}
              </p>
            </button>
          );
        })}
      </div>
    </BentoWorkspaceSidebar>
  );
}
