'use client';

import { CheckIcon } from 'lucide-react';
import type { MascotStudioConfig } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { MASCOT_STARTER_PRESETS, isMascotPresetMatch } from '../model/mascot-presets';

interface MascotStudioPresetSidebarProps {
  open: boolean;
  config: MascotStudioConfig;
  onApplyPreset: (partial: Partial<MascotStudioConfig>) => void;
}

export function MascotStudioPresetSidebar({
  open,
  config,
  onApplyPreset,
}: MascotStudioPresetSidebarProps) {
  return (
    <BentoWorkspaceSidebar
      open={open}
      side="left"
      widthClassName="w-[272px] sm:w-[288px] lg:w-[304px]"
      className="z-20 max-sm:absolute max-sm:inset-y-0 max-sm:left-0 max-sm:shadow-xl"
    >
      <div className="flex h-full flex-col bg-card">
        <div className="shrink-0 border-b border-border/75 px-3.5 py-2.5">
          <p className="text-xs font-semibold text-foreground">Preset Tema Maskot</p>
          <p className="text-[11px] text-muted-foreground">
            Mulai cepat dari kombinasi karakter yang sudah dituning.
          </p>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {MASCOT_STARTER_PRESETS.map((preset) => {
            const active = isMascotPresetMatch(config, preset);
            const bodyHex = preset.config.color ?? config.color;
            const auraHex = preset.config.auraColor ?? config.auraColor;
            const angryHex =
              preset.config.angryBodyColor && preset.config.angryBodyColor !== 'auto'
                ? preset.config.angryBodyColor
                : auraHex;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.config)}
                className={cn(
                  'flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-all',
                  active
                    ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                    : 'border-border/75 bg-background/60 hover:border-foreground/30 hover:bg-muted/40',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {preset.name}
                  </span>
                  <Badge variant={active ? 'default' : 'secondary'} className="shrink-0 text-[10px]">
                    {active ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckIcon className="size-3" />
                        Aktif
                      </span>
                    ) : (
                      preset.badge
                    )}
                  </Badge>
                </div>

                <p className="text-[11px] leading-snug text-muted-foreground">{preset.subtitle}</p>

                <div className="flex items-center gap-1.5 pt-0.5">
                  <span
                    className="size-3.5 rounded-full border border-white/25"
                    style={{ backgroundColor: bodyHex }}
                    title={`Tubuh ${bodyHex}`}
                  />
                  <span
                    className="size-3.5 rounded-full border border-white/25"
                    style={{ backgroundColor: auraHex }}
                    title={`Aura ${auraHex}`}
                  />
                  <span
                    className="size-3.5 rounded-full border border-white/25"
                    style={{ backgroundColor: angryHex }}
                    title={`Angry ${angryHex}`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </BentoWorkspaceSidebar>
  );
}
