'use client';

import { useMemo } from 'react';
import { GranularShelterAtom } from './atoms';
import { DotMatrixMolecule, ShimmerLabelMolecule } from './molecules';
import { GRANULAR_VARIANT_PRESETS, LED_PALETTES } from './palettes';
import type {
  GranularPalette,
  GranularPaletteKey,
  GranularReducedMotionPolicy,
  GranularShelterMode,
  GranularSize,
  GranularSurfaceTone,
  GranularVariantId,
  MatrixShape,
  ShaderCorner,
} from './types';

const DOT_METRICS: Record<GranularSize, { dotSize: number; gap: number; bloomScale: number }> = {
  xs: { dotSize: 2.2, gap: 1.4, bloomScale: 0.72 },
  sm: { dotSize: 2.8, gap: 1.7, bloomScale: 0.85 },
  md: { dotSize: 4.0, gap: 2.2, bloomScale: 1.0 },
  lg: { dotSize: 5.4, gap: 2.8, bloomScale: 1.25 },
  macro: { dotSize: 8.6, gap: 4.6, bloomScale: 1.65 },
};

export interface GranularProcessingIndicatorProps {
  variant?: GranularVariantId;
  palette?: GranularPaletteKey | GranularPalette;
  messages?: string | readonly string[];
  shelter?: GranularShelterMode;
  shaderCorner?: ShaderCorner;
  shaderIntensity?: number;
  matrixShape?: MatrixShape;
  matrixHousing?: boolean;
  size?: GranularSize;
  surfaceTone?: GranularSurfaceTone;
  messageCycle?: number;
  shimmerPeriod?: number;
  paused?: boolean;
  speed?: number;
  /** How OS prefers-reduced-motion affects animation playback (defaults to `'ignore'`). */
  reducedMotionPolicy?: GranularReducedMotionPolicy;
  ariaLabel?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Agnostic, configurable 60fps LED matrix + kinetic shimmer status organism.
 * Supports borderless capsule shelters with inner-corner shaders (`pill`) or bare inline layout (`none`).
 */
export function GranularProcessingIndicator({
  variant = 'orbital-breath',
  palette,
  messages,
  shelter = 'pill',
  shaderCorner = 'top-left',
  shaderIntensity = 0.2,
  matrixShape,
  matrixHousing,
  size = 'md',
  surfaceTone = 'dark',
  messageCycle,
  shimmerPeriod,
  paused = false,
  speed = 1,
  reducedMotionPolicy = 'ignore',
  ariaLabel,
  onClick,
  className,
}: GranularProcessingIndicatorProps) {
  const preset = GRANULAR_VARIANT_PRESETS[variant];

  const resolvedPalette = useMemo<GranularPalette>(() => {
    if (!palette) return LED_PALETTES[preset.paletteKey];
    if (typeof palette === 'string') return LED_PALETTES[palette];
    return palette;
  }, [palette, preset.paletteKey]);

  const messagesKey =
    typeof messages === 'string'
      ? `s:${messages}`
      : messages && messages.length > 0
        ? `a:${messages.join('\u0000')}`
        : 'd';

  const resolvedMessages = useMemo<readonly string[]>(() => {
    if (typeof messages === 'string') return [messages];
    if (messages && messages.length > 0) return messages;
    return preset.defaultMessages;
    // Keyed by joined message content so inline array literals keep clock/shimmer stable across re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messagesKey, preset.defaultMessages]);

  const metrics = DOT_METRICS[size];
  const showLensHousing = matrixHousing ?? shelter === 'pill';

  return (
    <GranularShelterAtom
      shelter={shelter}
      size={size}
      shaderCorner={shaderCorner}
      shaderIntensity={shaderIntensity}
      brightRgb={resolvedPalette.brightRgb}
      ariaLabel={ariaLabel}
      onClick={onClick}
      className={className}
    >
      <DotMatrixMolecule
        variantId={preset.id}
        palette={resolvedPalette}
        matrixShape={matrixShape}
        dotSize={metrics.dotSize}
        gap={metrics.gap}
        bloomScale={metrics.bloomScale}
        lensHousing={showLensHousing}
        paused={paused}
        speed={speed}
        reducedMotionPolicy={reducedMotionPolicy}
      />
      <ShimmerLabelMolecule
        messages={resolvedMessages}
        palette={resolvedPalette}
        period={shimmerPeriod ?? preset.shimmerPeriod}
        phaseOffset={preset.shimmerPhaseOffset}
        messageCycle={messageCycle ?? preset.messageCycle}
        messagePhaseOffset={preset.messagePhaseOffset}
        size={size}
        surfaceTone={shelter === 'pill' ? 'dark' : surfaceTone}
        paused={paused}
        speed={speed}
        reducedMotionPolicy={reducedMotionPolicy}
      />
    </GranularShelterAtom>
  );
}
