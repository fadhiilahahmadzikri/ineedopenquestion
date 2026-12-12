'use client';

import { MinusIcon } from 'lucide-react';
import {
  MASCOT_ANGRY_AURA_PRESETS,
  MASCOT_ANGRY_BODY_PRESETS,
  MASCOT_ANGRY_BUBBLE_PRESETS,
  MASCOT_ANGRY_TEXT_PRESETS,
  MASCOT_AURA_PRESETS,
  MASCOT_DARK_VOID_PRESETS,
  MASCOT_PREVIEW_BG_PRESETS,
  MASCOT_SLIDER_BOUNDS,
  MASCOT_SMOKE_PRESETS,
  MASCOT_STUDIO_CONFIG,
  type MascotStudioConfig,
} from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { ScrubField } from '@/shared/ui/scrub-field';
import { MascotColorSwatchGrid } from './MascotColorSwatchGrid';

interface MascotColorTintGroupProps {
  config: MascotStudioConfig;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
}

export function MascotColorTintGroup({ config, onPatch }: MascotColorTintGroupProps) {
  const handleAddSwatch = (rawHex: string) => {
    const hex = rawHex.toUpperCase();
    const exists = config.palette.some((c) => c.toUpperCase() === hex);
    if (exists) {
      onPatch({ color: hex });
      return;
    }
    const nextPalette =
      config.palette.length >= MASCOT_STUDIO_CONFIG.MAX_PALETTE_COLORS
        ? [...config.palette.slice(1), hex]
        : [...config.palette, hex];
    onPatch({ palette: nextPalette, color: hex });
  };

  const handleRemoveActiveSwatch = () => {
    if (config.palette.length <= 1) return;
    const filtered = config.palette.filter(
      (c) => c.toUpperCase() !== config.color.toUpperCase(),
    );
    const nextPalette = filtered.length > 0 ? filtered : config.palette.slice(0, -1);
    const nextColor = nextPalette[nextPalette.length - 1] ?? config.color;
    onPatch({ palette: nextPalette, color: nextColor });
  };

  return (
    <div className="space-y-4">
      <GroupedSection title="Palet Tubuh">
        <GroupedList>
          <GroupedListItem flush className="space-y-2.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                Warna Utama Tubuh
              </span>
              <span className="font-mono text-[10px] text-foreground">{config.color}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {config.palette.map((hex) => {
                const selected = hex.toUpperCase() === config.color.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Pilih warna tubuh ${hex}`}
                    aria-pressed={selected}
                    onClick={() => onPatch({ color: hex })}
                    className={cn(
                      'size-7 rounded-md border transition-all',
                      selected
                        ? 'scale-105 border-primary ring-2 ring-primary/40'
                        : 'border-border/75 hover:border-foreground/50',
                    )}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}

              <label
                title="Tambah warna tubuh ke palet"
                className="flex size-7 cursor-pointer items-center justify-center rounded-md border border-dashed border-border/80 bg-muted/40 text-xs font-semibold text-foreground hover:border-foreground/50"
              >
                <input
                  type="color"
                  aria-label="Tambah warna palet tubuh"
                  value={config.color}
                  onChange={(event) => handleAddSwatch(event.target.value)}
                  className="sr-only"
                />
                <span>+</span>
              </label>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={config.palette.length <= 1}
                onClick={handleRemoveActiveSwatch}
                className="size-7"
                aria-label="Hapus warna terpilih dari palet"
              >
                <MinusIcon className="size-3.5" />
              </Button>
            </div>
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Aura Utama"
              presets={MASCOT_AURA_PRESETS}
              value={config.auraColor}
              allowCustomPicker
              onChange={(val) => onPatch({ auraColor: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Kabut & Jejak"
              presets={MASCOT_SMOKE_PRESETS}
              value={config.smokeColor}
              allowCustomPicker
              onChange={(val) => onPatch({ smokeColor: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Nada Dark Void"
              presets={MASCOT_DARK_VOID_PRESETS}
              value={config.darkVoidColor}
              allowCustomPicker
              onChange={(val) => onPatch({ darkVoidColor: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Latar Kanvas Pratinjau"
              presets={MASCOT_PREVIEW_BG_PRESETS}
              value={config.previewBgColor}
              allowCustomPicker
              onChange={(val) => onPatch({ previewBgColor: val })}
            />
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Konfigurasi Warna Angry"
        description="Atur tint tubuh, api aura, dan palet bubble khusus ketika ekspresi marah aktif."
      >
        <GroupedList>
          <GroupedListItem flush className="space-y-3 p-3">
            <MascotColorSwatchGrid
              label="Tint Tubuh Angry"
              presets={MASCOT_ANGRY_BODY_PRESETS}
              value={config.angryBodyColor}
              allowCustomPicker
              onChange={(val) => onPatch({ angryBodyColor: val })}
            />

            <ScrubField
              label="Intensitas Tint Angry"
              value={config.angryTintStrength}
              min={MASCOT_SLIDER_BOUNDS.angryTintStrength.min}
              max={MASCOT_SLIDER_BOUNDS.angryTintStrength.max}
              step={MASCOT_SLIDER_BOUNDS.angryTintStrength.step}
              onChange={(val) => onPatch({ angryTintStrength: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Aura Api Angry"
              presets={MASCOT_ANGRY_AURA_PRESETS}
              value={config.angryAuraColor}
              allowCustomPicker
              onChange={(val) => onPatch({ angryAuraColor: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Warna Bubble Angry"
              presets={MASCOT_ANGRY_BUBBLE_PRESETS}
              value={config.angryBubbleColor}
              allowCustomPicker
              onChange={(val) => onPatch({ angryBubbleColor: val })}
            />
          </GroupedListItem>

          <GroupedListItem flush className="p-3">
            <MascotColorSwatchGrid
              label="Teks Bubble Angry"
              presets={MASCOT_ANGRY_TEXT_PRESETS}
              value={config.angryBubbleTextColor}
              allowCustomPicker
              onChange={(val) => onPatch({ angryBubbleTextColor: val })}
            />
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
