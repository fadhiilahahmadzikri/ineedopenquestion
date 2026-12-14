'use client';

import {
  DITHER_OKLCH_PALETTES,
  DITHER_TEXTURE_STRATEGIES,
} from '@/features/customize-background';
import {
  QR_STUDIO_LIMITS,
  type DitherPalettePresetId,
  type DitherTextureId,
  type QrBackgroundType,
  type QrDotColorMode,
  type QrDotStyle,
  type QrEyeStyle,
  type QrLogoMode,
  type QrStudioConfig,
} from '@/shared/config';
import type { QrContrastEvaluation } from '@/shared/ui/styled-qr';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';

interface QrStudioControlsSidebarProps {
  open: boolean;
  draft: QrStudioConfig;
  contrast: QrContrastEvaluation;
  onPatch: (partial: Partial<QrStudioConfig>) => void;
}

const DOT_STYLE_LABELS: Record<QrDotStyle, string> = {
  dots: 'Bulat',
  rounded: 'Halus',
  square: 'Kotak',
};

const EYE_STYLE_LABELS: Record<QrEyeStyle, string> = {
  rounded: 'Lengkung',
  circle: 'Cincin',
  square: 'Tajam',
};

const LOGO_MODE_LABELS: Record<QrLogoMode, string> = {
  brand: 'Logo',
  mascot: 'Maskot',
  none: 'Tanpa',
};

function OptionButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'min-h-9 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'border-primary bg-primary/15 text-foreground'
          : 'border-border/70 bg-muted/20 text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
}

export function QrStudioControlsSidebar({
  open,
  draft,
  contrast,
  onPatch,
}: QrStudioControlsSidebarProps) {
  const activeStrategyName =
    DITHER_TEXTURE_STRATEGIES.find((item) => item.id === draft.ditherTextureId)?.name ??
    draft.ditherTextureId;
  const activePaletteName = DITHER_OKLCH_PALETTES[draft.ditherPaletteId]?.name ?? draft.ditherPaletteId;

  return (
    <BentoWorkspaceSidebar open={open} side="right" widthClassName="md:w-80">
      <div className="flex items-center justify-between border-b border-border/60 px-3.5 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Kustomisasi QR
        </span>
        <Badge variant={contrast.passesAa ? 'secondary' : 'destructive'} className="text-[11px]">
          Kontras {contrast.worstRatio.toFixed(1)}:1
        </Badge>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3.5 text-sm">
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-muted-foreground">Latar Belakang QR</Label>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['flame_fluid', 'Flame Fluid'],
                ['dither', 'Dithering OKLCH'],
              ] as Array<[QrBackgroundType, string]>
            ).map(([bgKey, label]) => (
              <OptionButton
                key={bgKey}
                active={draft.backgroundType === bgKey}
                onClick={() => onPatch({ backgroundType: bgKey })}
                label={label}
              />
            ))}
          </div>

          {draft.backgroundType === 'flame_fluid' ? (
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">Lengkungan Ombak</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <OptionButton
                    active={draft.fluidCurveMode === 'dome'}
                    onClick={() => onPatch({ fluidCurveMode: 'dome' })}
                    label="Kubah"
                  />
                  <OptionButton
                    active={draft.fluidCurveMode === 'bowl'}
                    onClick={() => onPatch({ fluidCurveMode: 'bowl' })}
                    label="Cekung"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Intensitas Asap</span>
                  <span className="tabular-nums text-foreground">
                    {Math.round(draft.fluidSmokeIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={QR_STUDIO_LIMITS.MIN_FLUID_SMOKE}
                  max={QR_STUDIO_LIMITS.MAX_FLUID_SMOKE}
                  step={0.02}
                  value={draft.fluidSmokeIntensity}
                  onChange={(e) => onPatch({ fluidSmokeIntensity: Number(e.target.value) })}
                  className="w-full accent-primary"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">Sumber Tekstur Dither</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <OptionButton
                    active={draft.ditherSource === 'dashboard'}
                    onClick={() => onPatch({ ditherSource: 'dashboard' })}
                    label="Ikuti Studio"
                  />
                  <OptionButton
                    active={draft.ditherSource === 'custom'}
                    onClick={() => onPatch({ ditherSource: 'custom' })}
                    label="Kustom QR"
                  />
                </div>
              </div>

              {draft.ditherSource === 'custom' ? (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Pola Tekstur</span>
                    <Select
                      value={draft.ditherTextureId}
                      onValueChange={(val) => {
                        if (val) onPatch({ ditherTextureId: val as DitherTextureId });
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{activeStrategyName}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {DITHER_TEXTURE_STRATEGIES.map((strategy) => (
                          <SelectItem key={strategy.id} value={strategy.id}>
                            {strategy.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Palet OKLCH</span>
                    <Select
                      value={draft.ditherPaletteId}
                      onValueChange={(val) => {
                        if (val) {
                          onPatch({
                            ditherPaletteId: val as DitherPalettePresetId,
                            ditherUseCustomColor: false,
                          });
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{activePaletteName}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(DITHER_OKLCH_PALETTES).map((palette) => (
                          <SelectItem key={palette.id} value={palette.id}>
                            {palette.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Opasitas Tekstur</span>
                      <span className="tabular-nums text-foreground">
                        {Math.round(draft.ditherOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={QR_STUDIO_LIMITS.MIN_DITHER_OPACITY}
                      max={QR_STUDIO_LIMITS.MAX_DITHER_OPACITY}
                      step={0.05}
                      value={draft.ditherOpacity}
                      onChange={(e) => onPatch({ ditherOpacity: Number(e.target.value) })}
                      className="w-full accent-primary"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Otomatis menyinkronkan pola dan palet dari menu Ubah Background Body.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2.5 border-t border-border/60 pt-4">
          <Label className="text-xs font-semibold text-muted-foreground">Gaya Titik &amp; Mata QR</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['dots', 'rounded', 'square'] as const).map((style) => (
              <OptionButton
                key={style}
                active={draft.dotStyle === style}
                onClick={() => onPatch({ dotStyle: style })}
                label={DOT_STYLE_LABELS[style]}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(['rounded', 'circle', 'square'] as const).map((eye) => (
              <OptionButton
                key={eye}
                active={draft.eyeStyle === eye}
                onClick={() => onPatch({ eyeStyle: eye })}
                label={EYE_STYLE_LABELS[eye]}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {(
              [
                ['solid', 'Warna Solid'],
                ['gradient', 'Gradasi Dua Nada'],
              ] as Array<[QrDotColorMode, string]>
            ).map(([colorMode, label]) => (
              <OptionButton
                key={colorMode}
                active={draft.dotColorMode === colorMode}
                onClick={() => onPatch({ dotColorMode: colorMode })}
                label={label}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Titik</span>
              <input
                type="color"
                aria-label="Warna titik QR"
                value={draft.dotColor}
                onChange={(e) => onPatch({ dotColor: e.target.value.toUpperCase() })}
                className="h-9 w-full cursor-pointer rounded-md border border-border bg-transparent p-0.5"
              />
            </label>
            {draft.dotColorMode === 'gradient' ? (
              <label className="space-y-1 text-[11px] text-muted-foreground">
                <span>Gradasi</span>
                <input
                  type="color"
                  aria-label="Warna akhir gradasi QR"
                  value={draft.dotGradientEnd}
                  onChange={(e) => onPatch({ dotGradientEnd: e.target.value.toUpperCase() })}
                  className="h-9 w-full cursor-pointer rounded-md border border-border bg-transparent p-0.5"
                />
              </label>
            ) : null}
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Sudut Mata</span>
              <input
                type="color"
                aria-label="Warna sudut mata QR"
                value={draft.eyeColor}
                onChange={(e) => onPatch({ eyeColor: e.target.value.toUpperCase() })}
                className="h-9 w-full cursor-pointer rounded-md border border-border bg-transparent p-0.5"
              />
            </label>
          </div>
        </div>

        <div className="space-y-3 border-t border-border/60 pt-4">
          <Label className="text-xs font-semibold text-muted-foreground">Logo Tengah &amp; Poster</Label>
          <div className="grid grid-cols-3 gap-1.5">
            {(['brand', 'mascot', 'none'] as const).map((logo) => (
              <OptionButton
                key={logo}
                active={draft.logoMode === logo}
                onClick={() => onPatch({ logoMode: logo })}
                label={LOGO_MODE_LABELS[logo]}
              />
            ))}
          </div>

          {draft.logoMode !== 'none' ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Ukuran Logo (ECC Level H)</span>
                <span className="tabular-nums text-foreground">{draft.logoScalePct}%</span>
              </div>
              <input
                type="range"
                min={QR_STUDIO_LIMITS.MIN_LOGO_SCALE_PCT}
                max={QR_STUDIO_LIMITS.MAX_LOGO_SCALE_PCT}
                step={1}
                value={draft.logoScalePct}
                onChange={(e) => onPatch({ logoScalePct: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </div>
          ) : null}

          <label className="flex items-center justify-between gap-2 text-xs">
            <span className="text-foreground">Maskot terbang di atas judul</span>
            <Switch
              checked={draft.showMascot}
              onCheckedChange={(checked) => onPatch({ showMascot: checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-xs">
            <span className="text-foreground">Kotak judul wawancara</span>
            <Switch
              checked={draft.showTitle}
              onCheckedChange={(checked) => onPatch({ showTitle: checked })}
            />
          </label>
        </div>

        {!contrast.passesAa ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            Kontras titik QR terhadap puncak warna latar berada di bawah 4.5:1. Gunakan titik atau
            sudut mata yang lebih terang agar ponsel memindai seketika.
          </div>
        ) : null}
      </div>
    </BentoWorkspaceSidebar>
  );
}
