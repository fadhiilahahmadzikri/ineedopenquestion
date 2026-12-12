'use client';

import { ShuffleIcon } from 'lucide-react';
import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Label } from '@/shared/ui/label';
import { ScrubField } from '@/shared/ui/scrub-field';
import { Switch } from '@/shared/ui/switch';
import type {
  DashboardDitherConfig,
  DitherHeightAnchor,
  DitherPixelShape,
  DitherThemeMode,
} from '../model/types';
import { OklchColorPickerField } from './OklchColorPickerField';

interface DitherStudioControlsSidebarProps {
  open: boolean;
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  onPatch: (partial: Partial<DashboardDitherConfig>) => void;
}

const HEIGHT_ANCHOR_OPTIONS: ReadonlyArray<{ id: DitherHeightAnchor; label: string }> = [
  { id: 'bottom', label: 'Bawah' },
  { id: 'top', label: 'Atas' },
  { id: 'center', label: 'Tengah' },
  { id: 'edges', label: 'Tepi' },
];

const SHAPE_OPTIONS: ReadonlyArray<{ id: DitherPixelShape; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'square', label: 'Kotak' },
  { id: 'dot', label: 'Titik' },
  { id: 'diamond', label: 'Berlian' },
  { id: 'cross', label: 'Silang' },
  { id: 'bar', label: 'Batang' },
];

const BOUNDS = DASHBOARD_DITHER_CONFIG.BOUNDS;
const DEFAULTS = DASHBOARD_DITHER_CONFIG.DEFAULT;

export function DitherStudioControlsSidebar({
  open,
  config,
  mode,
  onPatch,
}: DitherStudioControlsSidebarProps) {
  return (
    <BentoWorkspaceSidebar
      open={open}
      side="right"
      widthClassName="w-[336px] sm:w-[364px] lg:w-[388px]"
      className="z-20 max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:shadow-xl"
    >
      <div className="h-full overflow-y-auto bg-card divide-y divide-border/65">
        <section className="space-y-2.5 p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <Label htmlFor="studio-enabled-switch" className="text-xs font-semibold text-foreground">
                Aktifkan di Body Dashboard
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Terapkan tekstur pada seluruh halaman admin.
              </p>
            </div>
            <Switch
              id="studio-enabled-switch"
              checked={config.enabled}
              onCheckedChange={(checked) => onPatch({ enabled: checked })}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Label htmlFor="studio-animated-switch" className="text-xs text-muted-foreground">
              Animasi Berkilau
            </Label>
            <Switch
              id="studio-animated-switch"
              size="sm"
              checked={config.animated}
              onCheckedChange={(checked) => onPatch({ animated: checked })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="studio-invert-switch" className="text-xs text-muted-foreground">
              Inversi Intensitas Piksel
            </Label>
            <Switch
              id="studio-invert-switch"
              size="sm"
              checked={config.invert}
              onCheckedChange={(checked) => onPatch({ invert: checked })}
            />
          </div>
        </section>

        <section className="p-3">
          <OklchColorPickerField config={config} mode={mode} onPatch={onPatch} />
        </section>

        <section className="space-y-2.5 p-3">
          <span className="block text-xs font-semibold tracking-wide text-foreground uppercase">
            Geometri & Komposisi
          </span>

          <div className="grid grid-cols-1 gap-1.5">
            <ScrubField
              id="dither-opacity"
              label="Opasitas"
              suffix="%"
              value={Math.round(config.opacity * 100)}
              defaultValue={BOUNDS.OPACITY.defaultPct}
              min={BOUNDS.OPACITY.min}
              max={BOUNDS.OPACITY.max}
              step={BOUNDS.OPACITY.step}
              onChange={(val) => onPatch({ opacity: Number((val / 100).toFixed(2)) })}
            />
            <ScrubField
              id="dither-density"
              label="Kepadatan"
              suffix="%"
              value={Math.round(config.density * 100)}
              defaultValue={BOUNDS.DENSITY.defaultPct}
              min={BOUNDS.DENSITY.min}
              max={BOUNDS.DENSITY.max}
              step={BOUNDS.DENSITY.step}
              onChange={(val) => onPatch({ density: Number((val / 100).toFixed(2)) })}
            />
            <ScrubField
              id="dither-contrast"
              label="Kontras"
              suffix="x"
              value={Number(config.contrast.toFixed(2))}
              defaultValue={BOUNDS.CONTRAST.defaultVal}
              min={BOUNDS.CONTRAST.min}
              max={BOUNDS.CONTRAST.max}
              step={BOUNDS.CONTRAST.step}
              sensitivity={140}
              onChange={(val) => onPatch({ contrast: Number(val.toFixed(2)) })}
            />
            <ScrubField
              id="dither-pixel-size"
              label="Ukuran Piksel"
              suffix="px"
              value={config.pixelSize}
              defaultValue={BOUNDS.PIXEL_SIZE.defaultPx}
              min={BOUNDS.PIXEL_SIZE.min}
              max={BOUNDS.PIXEL_SIZE.max}
              step={BOUNDS.PIXEL_SIZE.step}
              onChange={(val) => onPatch({ pixelSize: Math.round(val) })}
            />
            <ScrubField
              id="dither-gap"
              label="Celah Kisi"
              suffix="px"
              value={config.gap}
              defaultValue={BOUNDS.GAP.defaultPx}
              min={BOUNDS.GAP.min}
              max={BOUNDS.GAP.max}
              step={BOUNDS.GAP.step}
              onChange={(val) => onPatch({ gap: Math.round(val) })}
            />
            <ScrubField
              id="dither-height"
              label="Tinggi Area"
              suffix="%"
              value={Math.round(config.ditherHeight * 100)}
              defaultValue={BOUNDS.DITHER_HEIGHT.defaultPct}
              min={BOUNDS.DITHER_HEIGHT.min}
              max={BOUNDS.DITHER_HEIGHT.max}
              step={BOUNDS.DITHER_HEIGHT.step}
              onChange={(val) => onPatch({ ditherHeight: Number((val / 100).toFixed(2)) })}
            />
            <div className="flex items-center gap-1.5">
              <div className="min-w-0 flex-1">
                <ScrubField
                  id="dither-seed"
                  label="Seed Acak"
                  value={config.seed}
                  defaultValue={DEFAULTS.seed}
                  min={BOUNDS.SEED.min}
                  max={BOUNDS.SEED.max}
                  step={BOUNDS.SEED.step}
                  onChange={(val) => onPatch({ seed: Math.round(val) })}
                />
              </div>
              <ActionIconButton
                label="Acak seed baru"
                icon={<ShuffleIcon className="size-3.5" />}
                onClick={() => onPatch({ seed: Math.floor(1 + Math.random() * 99998) })}
              />
            </div>
          </div>
        </section>

        <section className="space-y-2 p-3">
          <span className="block text-xs font-semibold tracking-wide text-foreground uppercase">
            Jangkar Area
          </span>
          <div className="grid grid-cols-4 gap-1">
            {HEIGHT_ANCHOR_OPTIONS.map((anchor) => {
              const active = config.heightAnchor === anchor.id;
              return (
                <button
                  key={anchor.id}
                  type="button"
                  onClick={() => onPatch({ heightAnchor: anchor.id })}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary/12 text-foreground'
                      : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground',
                  )}
                >
                  {anchor.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-2 p-3">
          <span className="block text-xs font-semibold tracking-wide text-foreground uppercase">
            Bentuk Glif Piksel
          </span>
          <div className="grid grid-cols-3 gap-1">
            {SHAPE_OPTIONS.map((shape) => {
              const active = config.shapeOverride === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => onPatch({ shapeOverride: shape.id })}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary/12 text-foreground'
                      : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground',
                  )}
                >
                  {shape.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </BentoWorkspaceSidebar>
  );
}
