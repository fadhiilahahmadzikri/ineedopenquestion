'use client';

import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Label } from '@/shared/ui/label';
import { ScrubField } from '@/shared/ui/scrub-field';
import {
  DITHER_OKLCH_PALETTES,
  hexToOklch,
  oklchToCss,
  oklchToHex,
  resolveDitherThemeTokens,
} from '../model/oklch-palettes';
import type {
  DashboardDitherConfig,
  DitherColorSource,
  DitherThemeMode,
  OklchColor,
} from '../model/types';

interface OklchColorPickerFieldProps {
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  onPatch: (partial: Partial<DashboardDitherConfig>) => void;
}

const SOURCE_OPTIONS: ReadonlyArray<{ id: DitherColorSource; label: string }> = [
  { id: 'codebase', label: 'Codebase' },
  { id: 'preset', label: 'Preset' },
  { id: 'custom', label: 'OKLCH' },
];

const BOUNDS = DASHBOARD_DITHER_CONFIG.BOUNDS;

/**
 * Perceptual OKLCH color selector supporting inherited codebase theme tokens,
 * curated 8-preset palettes, and custom sRGB-synced L/C/H `ScrubField` channels.
 */
export function OklchColorPickerField({
  config,
  mode,
  onPatch,
}: OklchColorPickerFieldProps) {
  const resolvedTokens = resolveDitherThemeTokens(config, mode);
  const customHex = oklchToHex(config.customColor);
  const presets = Object.values(DITHER_OKLCH_PALETTES);

  const patchCustomColor = (next: Partial<OklchColor>) => {
    onPatch({
      colorSource: 'custom',
      customColor: { ...config.customColor, ...next },
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
          Warna OKLCH
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {oklchToCss(resolvedTokens.accent)}
        </span>
      </div>

      <div
        role="group"
        aria-label="Sumber warna tekstur"
        className="grid grid-cols-3 gap-1 rounded-lg border border-border/60 bg-muted/40 p-1"
      >
        {SOURCE_OPTIONS.map((option) => {
          const active = config.colorSource === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onPatch({ colorSource: option.id })}
              className={cn(
                'rounded-md px-2 py-1 text-xs font-medium transition-colors',
                active
                  ? 'bg-card text-foreground shadow-xs ring-1 ring-border/80'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {config.colorSource === 'codebase' && (
        <div className="rounded-lg border border-border/60 bg-muted/25 px-3 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-foreground">
              Obsidian & Alabaster ({mode === 'dark' ? 'Gelap' : 'Terang'})
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {[resolvedTokens.inkLow, resolvedTokens.inkMid, resolvedTokens.inkHigh, resolvedTokens.accent].map(
                (swatch, idx) => (
                  <span
                    key={idx}
                    className="size-3.5 rounded-full border border-border/60"
                    style={{ backgroundColor: oklchToCss(swatch) }}
                  />
                ),
              )}
            </div>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed">
            Mengikuti token warna aktif sistem pada globals.css secara otomatis.
          </p>
        </div>
      )}

      {config.colorSource === 'preset' && (
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((preset) => {
            const paletteTokens = preset[mode];
            const active = config.paletteId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onPatch({ paletteId: preset.id, colorSource: 'preset' })}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors',
                  active
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'border-border/60 bg-card/60 text-muted-foreground hover:border-border hover:text-foreground',
                )}
              >
                <span className="truncate font-medium">{preset.name}</span>
                <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: oklchToCss(paletteTokens.inkMid) }}
                  />
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: oklchToCss(paletteTokens.accent) }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {config.colorSource === 'custom' && (
        <div className="space-y-2.5 rounded-lg border border-border/60 bg-muted/20 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="oklch-hex-picker" className="text-xs font-medium text-foreground">
              Pilih Warna (Sinkron OKLCH)
            </Label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-muted-foreground uppercase">
                {customHex}
              </span>
              <input
                id="oklch-hex-picker"
                type="color"
                aria-label="Color picker sRGB ke OKLCH"
                value={customHex}
                onChange={(e) => {
                  const parsed = hexToOklch(e.target.value);
                  if (parsed) patchCustomColor(parsed);
                }}
                className="h-7 w-9 cursor-pointer rounded-md border border-border/70 bg-transparent p-0.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            <ScrubField
              id="oklch-l"
              label="Lightness (L)"
              suffix="%"
              value={Math.round(config.customColor.l * 100)}
              defaultValue={BOUNDS.OKLCH_L.defaultPct}
              min={BOUNDS.OKLCH_L.min}
              max={BOUNDS.OKLCH_L.max}
              step={BOUNDS.OKLCH_L.step}
              onChange={(val) => patchCustomColor({ l: Number((val / 100).toFixed(3)) })}
            />
            <ScrubField
              id="oklch-c"
              label="Chroma (C)"
              value={Number(config.customColor.c.toFixed(3))}
              defaultValue={BOUNDS.OKLCH_C.defaultVal}
              min={BOUNDS.OKLCH_C.min}
              max={BOUNDS.OKLCH_C.max}
              step={BOUNDS.OKLCH_C.step}
              sensitivity={180}
              onChange={(val) => patchCustomColor({ c: Number(val.toFixed(3)) })}
            />
            <ScrubField
              id="oklch-h"
              label="Hue (H)"
              suffix="deg"
              value={Math.round(config.customColor.h)}
              defaultValue={BOUNDS.OKLCH_H.defaultDeg}
              min={BOUNDS.OKLCH_H.min}
              max={BOUNDS.OKLCH_H.max}
              step={BOUNDS.OKLCH_H.step}
              onChange={(val) => patchCustomColor({ h: Math.round(val) })}
            />
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-muted-foreground">Skala Tinta Turunan</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {[resolvedTokens.inkLow, resolvedTokens.inkMid, resolvedTokens.inkHigh, resolvedTokens.accent].map(
                (swatch, idx) => (
                  <span
                    key={idx}
                    className="size-3.5 rounded-sm border border-border/60"
                    style={{ backgroundColor: oklchToCss(swatch) }}
                  />
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
