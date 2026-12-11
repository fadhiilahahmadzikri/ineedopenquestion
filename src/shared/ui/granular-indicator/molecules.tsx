'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';
import { LedPixelAtom, ShimmerCharAtom } from './atoms';
import { useGranularClockSubscription, useOptionalGranularClockShape } from './clock';
import {
  CELL_COUNT,
  GRID_SIZE,
  paintCharElement,
  paintLedElement,
  ROUND_MASK,
  smoothstep,
} from './math-paint';
import { createMatrixEngine, type MatrixEngine } from './matrix-engines';
import type {
  GranularPalette,
  GranularReducedMotionPolicy,
  GranularSize,
  GranularSurfaceTone,
  GranularVariantId,
  MatrixShape,
  RgbTriplet,
} from './types';

interface DotMatrixMoleculeProps {
  variantId: GranularVariantId;
  palette: GranularPalette;
  matrixShape?: MatrixShape;
  dotSize: number;
  gap: number;
  bloomScale?: number;
  lensHousing?: boolean;
  paused?: boolean;
  speed?: number;
  reducedMotionPolicy?: GranularReducedMotionPolicy;
}

/**
 * 7x7 LED matrix lens rendering either 37 circular or 49 square procedural diodes at 60fps.
 */
export function DotMatrixMolecule({
  variantId,
  palette,
  matrixShape: explicitShape,
  dotSize,
  gap,
  bloomScale = 1,
  lensHousing = true,
  paused = false,
  speed = 1,
  reducedMotionPolicy = 'ignore',
}: DotMatrixMoleculeProps) {
  const inheritedShape = useOptionalGranularClockShape();
  const matrixShape = explicitShape ?? inheritedShape ?? 'round';
  const isRound = matrixShape === 'round';

  const pixelRefs = useRef<Array<HTMLSpanElement | null>>(new Array(CELL_COUNT).fill(null));
  const prevValuesRef = useRef<Float32Array>(new Float32Array(CELL_COUNT).fill(-1));
  const engineRef = useRef<MatrixEngine | null>(null);

  useEffect(() => {
    engineRef.current = createMatrixEngine(variantId, matrixShape);
    prevValuesRef.current.fill(-1);
  }, [matrixShape, variantId]);

  const paintFrame = useCallback(
    (tSec: number, dtSec: number, isReset: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (isReset) {
        engine.reset();
        prevValuesRef.current.fill(-1);
      }

      const intensities = engine.sample(tSec, dtSec);
      const prev = prevValuesRef.current;
      const nodes = pixelRefs.current;

      for (let i = 0; i < CELL_COUNT; i++) {
        if (isRound && !ROUND_MASK[i]) continue;
        const val = intensities[i] ?? 0;
        if (Math.abs(val - (prev[i] ?? -1)) > 0.002) {
          prev[i] = val;
          const el = nodes[i];
          if (el) {
            paintLedElement(el, val, palette, bloomScale);
          }
        }
      }
    },
    [bloomScale, isRound, palette],
  );

  useGranularClockSubscription(paintFrame, { paused, speed, reducedMotionPolicy });

  const wrapperPad = lensHousing ? (dotSize > 7 ? (isRound ? 14 : 10) : dotSize >= 4 ? (isRound ? 6 : 5) : 3) : 0;

  return (
    <div
      aria-hidden="true"
      data-slot="granular-matrix"
      data-shape={matrixShape}
      className={cn(
        'relative flex shrink-0 items-center justify-center transition-[border-radius,padding] duration-300',
        lensHousing && (isRound ? 'rounded-full' : 'rounded-xl'),
      )}
      style={
        lensHousing
          ? {
              padding: `${wrapperPad}px`,
              background: isRound
                ? 'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.68) 70%, rgba(0,0,0,0.92) 100%)'
                : 'linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(0,0,0,0.65) 100%)',
              boxShadow: isRound
                ? 'inset 0 2px 7px rgba(0,0,0,0.9), inset 0 -1px 0 rgba(255,255,255,0.07)'
                : 'inset 0 2px 6px rgba(0,0,0,0.85), inset 0 -1px 0 rgba(255,255,255,0.05)',
            }
          : undefined
      }
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${GRID_SIZE}, ${dotSize}px)`,
          gridTemplateRows: `repeat(${GRID_SIZE}, ${dotSize}px)`,
          gap: `${gap}px`,
        }}
      >
        {Array.from({ length: CELL_COUNT }, (_, idx) => {
          if (isRound && !ROUND_MASK[idx]) {
            return (
              <span
                key={idx}
                aria-hidden="true"
                className="pointer-events-none block opacity-0"
                style={{ width: `${dotSize}px`, height: `${dotSize}px` }}
              />
            );
          }

          return (
            <LedPixelAtom
              key={idx}
              ref={(el) => {
                pixelRefs.current[idx] = el;
              }}
              dotSize={dotSize}
              offRgb={palette.offRgb}
            />
          );
        })}
      </div>
    </div>
  );
}

const TEXT_SIZE_CLASSES: Record<GranularSize, string> = {
  xs: 'text-[10.5px] font-medium',
  sm: 'text-xs font-medium',
  md: 'text-sm font-medium',
  lg: 'text-[15px] font-medium',
  macro: 'text-[28px] sm:text-[34px] font-normal',
};

const DARK_BASE_INK: RgbTriplet = [156, 163, 175];
const DARK_PEAK_INK: RgbTriplet = [248, 250, 252];
const LIGHT_BASE_INK: RgbTriplet = [75, 85, 99];
const LIGHT_PEAK_INK: RgbTriplet = [15, 23, 42];

interface ShimmerLabelMoleculeProps {
  messages: readonly string[];
  palette: GranularPalette;
  period?: number;
  phaseOffset?: number;
  messageCycle?: number;
  messagePhaseOffset?: number;
  size?: GranularSize;
  surfaceTone?: GranularSurfaceTone;
  paused?: boolean;
  speed?: number;
  reducedMotionPolicy?: GranularReducedMotionPolicy;
}

/**
 * Staggered character-level luminance shimmer wave displaying granular status messages
 * with single-pass screen reader accessibility.
 */
export function ShimmerLabelMolecule({
  messages,
  palette,
  period = 2.6,
  phaseOffset = 0,
  messageCycle = 4.0,
  messagePhaseOffset = 0,
  size = 'md',
  surfaceTone = 'dark',
  paused = false,
  speed = 1,
  reducedMotionPolicy = 'ignore',
}: ShimmerLabelMoleculeProps) {
  const normalizedMessages = useMemo(
    () => (messages.length > 0 ? messages : ['Memproses']),
    [messages],
  );

  const computeMsgIndex = useCallback(
    (tSec: number) => {
      if (normalizedMessages.length <= 1) return 0;
      const totalCycles = Math.floor(tSec / messageCycle + messagePhaseOffset);
      return ((totalCycles % normalizedMessages.length) + normalizedMessages.length) % normalizedMessages.length;
    },
    [messageCycle, messagePhaseOffset, normalizedMessages.length],
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const activeIdxRef = useRef(activeIdx);

  const currentText = normalizedMessages[activeIdx] ?? normalizedMessages[0] ?? 'Memproses';
  const chars = useMemo(() => currentText.split(''), [currentText]);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useLayoutEffect(() => {
    activeIdxRef.current = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    charRefs.current = charRefs.current.slice(0, chars.length);
  }, [chars.length]);

  const paintWave = useCallback(
    (tSec: number) => {
      const isLightAdaptive =
        surfaceTone === 'adaptive' &&
        typeof document !== 'undefined' &&
        !document.documentElement.classList.contains('dark');
      const baseInkRgb = isLightAdaptive ? LIGHT_BASE_INK : DARK_BASE_INK;
      const peakInkRgb = isLightAdaptive ? LIGHT_PEAK_INK : DARK_PEAK_INK;

      const isMulti = normalizedMessages.length > 1;
      if (isMulti) {
        const nextIdx = computeMsgIndex(tSec);
        if (nextIdx !== activeIdxRef.current) {
          activeIdxRef.current = nextIdx;
          setActiveIdx(nextIdx);
          return;
        }
      }

      const slotProgress = isMulti
        ? (((tSec / messageCycle + messagePhaseOffset) % 1) + 1) % 1
        : 0.5;
      const totalSpan = chars.length + 8;
      const waveWidth = 1.75;
      const shimmerCycle = (((tSec / period + phaseOffset) % 1) + 1) % 1;
      const waveCenter = -3.5 + shimmerCycle * totalSpan;
      const maxCharStep = Math.max(1, chars.length - 1);

      for (let i = 0; i < chars.length; i++) {
        const el = charRefs.current[i];
        if (!el) continue;

        let reveal = 1;
        let yOffset = 0;
        let blurPx = 0;

        if (isMulti) {
          const charNorm = i / maxCharStep;
          const enterStart = charNorm * 0.11;
          const enterEnd = enterStart + 0.11;
          const exitStart = 0.8 + charNorm * 0.095;
          const exitEnd = exitStart + 0.095;

          if (slotProgress < enterEnd) {
            const p = smoothstep(enterStart, enterEnd, slotProgress);
            reveal = p;
            yOffset = (1 - p) * 5.2;
            blurPx = (1 - p) * 2.6;
          } else if (slotProgress > exitStart) {
            const p = smoothstep(exitStart, exitEnd, slotProgress);
            reveal = 1 - p;
            yOffset = -p * 4.4;
            blurPx = p * 2.2;
          }
        }

        const dist = i - waveCenter;
        const glow = Math.exp(-(dist * dist) / (2 * waveWidth * waveWidth));
        paintCharElement(
          el,
          glow,
          palette.textAccent,
          baseInkRgb,
          peakInkRgb,
          reveal,
          yOffset,
          blurPx,
        );
      }
    },
    [
      chars.length,
      computeMsgIndex,
      messageCycle,
      messagePhaseOffset,
      normalizedMessages.length,
      palette.textAccent,
      period,
      phaseOffset,
      surfaceTone,
    ],
  );

  useGranularClockSubscription(paintWave, { paused, speed, reducedMotionPolicy });

  return (
    <span
      className={cn(
        'relative min-w-0 truncate font-sans leading-none tracking-[-0.01em] select-none',
        TEXT_SIZE_CLASSES[size],
      )}
    >
      <span className="sr-only">{currentText}</span>
      {chars.map((char, idx) => (
        <ShimmerCharAtom
          key={`${activeIdx}-${idx}`}
          ref={(el) => {
            charRefs.current[idx] = el;
          }}
          char={char}
        />
      ))}
    </span>
  );
}
