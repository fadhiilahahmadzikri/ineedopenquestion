'use client';

import { useId, useMemo } from 'react';
import {
  APP_PUBLIC_INFO,
  QR_BRAND_PNG_PATH,
  QR_STUDIO_LIMITS,
  type QrEyeStyle,
  type QrStudioConfig,
} from '@/shared/config';
import {
  QR_FINDER_BOX_SIZE,
  buildQrRenderModel,
} from './qr-matrix';
import { RetroGhostMiniAvatar } from '@/shared/ui/retro-ghost';
import { cn } from '@/shared/lib/utils';

export interface StyledQrCodeProps {
  value: string;
  config: QrStudioConfig;
  className?: string;
}

function FinderEyeSvg({
  col,
  row,
  eyeStyle,
  eyeColor,
}: {
  col: number;
  row: number;
  eyeStyle: QrEyeStyle;
  eyeColor: string;
}) {
  if (eyeStyle === 'circle') {
    const cx = col + QR_FINDER_BOX_SIZE / 2;
    const cy = row + QR_FINDER_BOX_SIZE / 2;
    return (
      <g>
        <circle
          cx={cx}
          cy={cy}
          r={QR_FINDER_BOX_SIZE / 2 - 0.5}
          fill="none"
          stroke={eyeColor}
          strokeWidth={1}
        />
        <circle cx={cx} cy={cy} r={1.5} fill={eyeColor} />
      </g>
    );
  }

  const outerRadius = eyeStyle === 'rounded' ? 1.5 : 0;
  const innerRadius = eyeStyle === 'rounded' ? 0.78 : 0;
  return (
    <g>
      <rect
        x={col + 0.5}
        y={row + 0.5}
        width={QR_FINDER_BOX_SIZE - 1}
        height={QR_FINDER_BOX_SIZE - 1}
        rx={outerRadius}
        fill="none"
        stroke={eyeColor}
        strokeWidth={1}
      />
      <rect
        x={col + 2}
        y={row + 2}
        width={3}
        height={3}
        rx={innerRadius}
        fill={eyeColor}
      />
    </g>
  );
}

/**
 * Transparent modern SVG QR renderer whose background stays open so animated shaders
 * or OKLCH dithering shine cleanly between circular/rounded dots and alignment eyes.
 */
export function StyledQrCode({ value, config, className }: StyledQrCodeProps) {
  const rawGradientId = useId();
  const gradientId = `qr-grad-${rawGradientId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const logoEnabled = config.logoMode !== 'none';

  const model = useMemo(
    () =>
      buildQrRenderModel(value, {
        errorCorrectionLevel: config.errorCorrectionLevel,
        logoEnabled,
        logoScalePct: config.logoScalePct,
      }),
    [value, config.errorCorrectionLevel, logoEnabled, config.logoScalePct],
  );

  const fillRef =
    config.dotColorMode === 'gradient' ? `url(#${gradientId})` : config.dotColor;

  const badgeDiameterPct = model.cutout
    ? ((model.cutout.radiusModules * 2 * 0.9) / model.totalSize) * 100
    : 0;

  return (
    <div
      className={cn('relative aspect-square w-full select-none bg-transparent', className)}
      data-qr-ecc={model.effectiveEcc}
      data-qr-dot-style={config.dotStyle}
    >
      <svg
        viewBox={`0 0 ${model.totalSize} ${model.totalSize}`}
        role="img"
        aria-label="Kode QR wawancara"
        className="size-full overflow-visible bg-transparent"
      >
        {config.dotColorMode === 'gradient' ? (
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={config.dotColor} />
              <stop offset="100%" stopColor={config.dotGradientEnd} />
            </linearGradient>
          </defs>
        ) : null}

        <g fill={fillRef}>
          {model.dataModules.map((mod) => {
            const x = model.quietZone + mod.col;
            const y = model.quietZone + mod.row;
            if (config.dotStyle === 'dots') {
              return (
                <circle
                  key={`${mod.row}-${mod.col}`}
                  cx={x + 0.5}
                  cy={y + 0.5}
                  r={0.41}
                />
              );
            }
            if (config.dotStyle === 'rounded') {
              return (
                <rect
                  key={`${mod.row}-${mod.col}`}
                  x={x + 0.08}
                  y={y + 0.08}
                  width={0.84}
                  height={0.84}
                  rx={0.25}
                />
              );
            }
            return (
              <rect
                key={`${mod.row}-${mod.col}`}
                x={x}
                y={y}
                width={1}
                height={1}
              />
            );
          })}
        </g>

        <g>
          {model.finderOrigins.map((origin) => (
            <FinderEyeSvg
              key={`eye-${origin.row}-${origin.col}`}
              col={model.quietZone + origin.col}
              row={model.quietZone + origin.row}
              eyeStyle={config.eyeStyle}
              eyeColor={config.eyeColor}
            />
          ))}
        </g>
      </svg>

      {logoEnabled && badgeDiameterPct > 0 ? (
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#060911]/88 p-[4%] shadow-[0_6px_22px_rgba(6,9,17,0.75)] backdrop-blur-sm"
          style={{
            width: `${badgeDiameterPct}%`,
            height: `${badgeDiameterPct}%`,
          }}
        >
          {config.logoMode === 'mascot' ? (
            <RetroGhostMiniAvatar
              fogColorHex={QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX}
              className="size-[88%]"
            />
          ) : (
            // Native <img> avoids extra image optimization hops inside dynamic client SVG wrappers
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={QR_BRAND_PNG_PATH}
              alt={APP_PUBLIC_INFO.APP_NAME}
              className="size-[90%] object-contain drop-shadow-[0_2px_10px_rgba(255,255,255,0.22)]"
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
