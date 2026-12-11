'use client';

import { forwardRef, memo, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import type { GranularShelterMode, GranularSize, RgbTriplet, ShaderCorner } from './types';

interface LedPixelAtomProps {
  dotSize: number;
  offRgb: RgbTriplet;
}

/** Individual circular micro-LED diode exposing a DOM ref for 60fps painting without React re-renders. */
export const LedPixelAtom = memo(
  forwardRef<HTMLSpanElement, LedPixelAtomProps>(function LedPixelAtom({ dotSize, offRgb }, ref) {
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className="block rounded-full will-change-[background-color,box-shadow]"
        style={{
          width: `${dotSize}px`,
          height: `${dotSize}px`,
          backgroundColor: `rgb(${offRgb[0]},${offRgb[1]},${offRgb[2]})`,
        }}
      />
    );
  }),
);

interface ShimmerCharAtomProps {
  char: string;
}

/** Single visual glyph inside a kinetic status label; full readable text is announced once via sr-only. */
export const ShimmerCharAtom = memo(
  forwardRef<HTMLSpanElement, ShimmerCharAtomProps>(function ShimmerCharAtom({ char }, ref) {
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className="inline-block will-change-[color,text-shadow,opacity,transform,filter]"
        style={{ opacity: 0.72 }}
      >
        {char === ' ' ? '\u00A0' : char}
      </span>
    );
  }),
);

const SHADER_ANCHOR_POS: Record<Exclude<ShaderCorner, 'none'>, string> = {
  'top-left': '0% 0%',
  'top-right': '100% 0%',
  'bottom-left': '0% 100%',
  'bottom-right': '100% 100%',
  left: '0% 50%',
  right: '100% 50%',
};

const PILL_SIZE_CLASSES: Record<GranularSize, string> = {
  xs: 'gap-1.5 px-2.5 py-1',
  sm: 'gap-2 px-3 py-1.5',
  md: 'gap-3 px-4 py-2.5',
  lg: 'gap-3.5 px-5 py-3',
  macro: 'gap-6 px-8 py-5',
};

const BARE_SIZE_CLASSES: Record<GranularSize, string> = {
  xs: 'gap-1.5',
  sm: 'gap-2',
  md: 'gap-2.5',
  lg: 'gap-3',
  macro: 'gap-5',
};

interface GranularShelterAtomProps {
  children: ReactNode;
  shelter?: GranularShelterMode;
  size?: GranularSize;
  shaderCorner?: ShaderCorner;
  shaderIntensity?: number;
  brightRgb?: RgbTriplet;
  ariaLabel?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Borderless configurable container for GranularProcessingIndicator.
 * Uses pure surface silhouette contours and optional inner corner shader gradients when `pill`,
 * or zero housing overhead when `none`.
 */
export function GranularShelterAtom({
  children,
  shelter = 'pill',
  size = 'md',
  shaderCorner = 'top-left',
  shaderIntensity = 0.2,
  brightRgb = [138, 196, 255],
  ariaLabel,
  onClick,
  className,
}: GranularShelterAtomProps) {
  const isBare = shelter === 'none';

  const shaderGradient =
    !isBare && shaderCorner !== 'none' && shaderIntensity > 0
      ? `radial-gradient(120% 145% at ${SHADER_ANCHOR_POS[shaderCorner]}, rgba(${brightRgb[0]},${brightRgb[1]},${brightRgb[2]},${Math.min(0.45, Math.max(0, shaderIntensity)).toFixed(3)}) 0%, rgba(${brightRgb[0]},${brightRgb[1]},${brightRgb[2]},${(Math.min(0.45, Math.max(0, shaderIntensity)) * 0.35).toFixed(3)}) 34%, transparent 72%)`
      : undefined;

  const content = (
    <>
      {shaderGradient ? (
        <span
          data-slot="granular-corner-shader"
          data-shader-corner={shaderCorner}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{ backgroundImage: shaderGradient }}
        />
      ) : null}
      <span className="relative z-10 inline-flex min-w-0 items-center gap-[inherit]">
        {children}
      </span>
    </>
  );

  if (isBare) {
    const bareClass = cn('inline-flex min-w-0 items-center', BARE_SIZE_CLASSES[size], className);
    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          data-slot="granular-shelter"
          data-shelter="none"
          className={cn(
            bareClass,
            'cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          {content}
        </button>
      );
    }
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={ariaLabel}
        data-slot="granular-shelter"
        data-shelter="none"
        className={bareClass}
      >
        {content}
      </div>
    );
  }

  const pillClasses = cn(
    'relative inline-flex max-w-full min-w-0 items-center overflow-hidden rounded-full text-left',
    PILL_SIZE_CLASSES[size],
    onClick && 'cursor-pointer transition-transform duration-200 hover:scale-[1.015] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
    className,
  );

  const silhouetteStyle = {
    background: 'linear-gradient(180deg, #0b0d13 0%, #05070b 100%)',
    boxShadow:
      size === 'macro'
        ? '0 28px 64px -16px rgba(0, 0, 0, 0.85), 0 8px 20px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 -2px 5px rgba(0, 0, 0, 0.9)'
        : '0 14px 30px -12px rgba(0, 0, 0, 0.72), 0 4px 10px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.075), inset 0 -1px 2px rgba(0, 0, 0, 0.85)',
  };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        data-slot="granular-shelter"
        data-shelter="pill"
        className={pillClasses}
        style={silhouetteStyle}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      data-slot="granular-shelter"
      data-shelter="pill"
      className={pillClasses}
      style={silhouetteStyle}
    >
      {content}
    </div>
  );
}
