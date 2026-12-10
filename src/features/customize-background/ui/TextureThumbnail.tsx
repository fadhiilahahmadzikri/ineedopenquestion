'use client';

import { useEffect, useMemo, useRef } from 'react';
import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { renderDitherFieldToCanvas } from '../lib/canvas-dither-renderer';
import { executeGenerateTextureMatrix } from '../model/generate-texture-matrix';
import type { DashboardDitherConfig, DitherThemeMode } from '../model/types';

interface TextureThumbnailProps {
  textureId: string;
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Compact static Canvas2D thumbnail rendering an individual texture strategy
 * for the gallery cards and settings summary row.
 */
export function TextureThumbnail({
  textureId,
  config,
  mode,
  width = DASHBOARD_DITHER_CONFIG.THUMBNAIL_WIDTH_PX,
  height = DASHBOARD_DITHER_CONFIG.THUMBNAIL_HEIGHT_PX,
  className,
}: TextureThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const previewConfig = useMemo<DashboardDitherConfig>(
    () => ({
      ...config,
      textureId,
      pixelSize: 2,
      gap: 1,
      density: Math.max(0.54, config.density),
      opacity: Math.max(0.75, config.opacity),
      ditherHeight: 1.0,
      heightAnchor: 'bottom',
      animated: false,
    }),
    [config, textureId],
  );

  const field = useMemo(
    () => executeGenerateTextureMatrix(width, height, previewConfig),
    [width, height, previewConfig],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderDitherFieldToCanvas(canvas, field, {
      config: previewConfig,
      mode,
      animPhase: 0,
      transparentBackground: false,
      dpr: 1,
    });
  }, [field, previewConfig, mode]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      aria-hidden="true"
      className={cn('block h-full w-full object-cover', className)}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
