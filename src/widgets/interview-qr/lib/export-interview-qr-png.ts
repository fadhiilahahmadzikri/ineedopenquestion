'use client';

import {
  executeGenerateTextureMatrix,
  renderDitherFieldToCanvas,
} from '@/features/customize-background';
import {
  APP_PUBLIC_INFO,
  QR_STUDIO_LIMITS,
  type DashboardDitherConfig,
  type QrStudioConfig,
} from '@/shared/config';
import { triggerBlobDownload } from '@/shared/lib/utils';
import { FluidWaveRenderer, ambientAudioSource } from '@/shared/lib/voice';
import { paintStyledQrToCanvas } from '@/shared/ui/styled-qr';
import { resolveEffectiveQrDitherConfig } from './resolve-qr-backdrop';

const GHOST_MASCOT_PNG_PATH = '/images/ghost-mascot.png';

export interface ExportInterviewQrPngOptions {
  url: string;
  interviewTitle: string;
  slug?: string;
  qrConfig: QrStudioConfig;
  dashboardDitherConfig: DashboardDitherConfig;
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCenteredLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Wawancara Suara'];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      lines.push(word);
      current = '';
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Composites a high-DPI portrait PNG poster containing the configured Flame Fluid or OKLCH
 * Dither backdrop, flying mascot sprite, interview title card, and transparent styled QR code.
 */
export async function exportInterviewQrPng({
  url,
  interviewTitle,
  slug,
  qrConfig,
  dashboardDitherConfig,
}: ExportInterviewQrPngOptions): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const width = QR_STUDIO_LIMITS.EXPORT_WIDTH_PX;
  const height = QR_STUDIO_LIMITS.EXPORT_HEIGHT_PX;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return false;

  ctx.fillStyle = QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX;
  ctx.fillRect(0, 0, width, height);

  if (qrConfig.backgroundType === 'flame_fluid') {
    const waveCanvas = document.createElement('canvas');
    waveCanvas.width = width;
    waveCanvas.height = Math.round(height * 0.88);
    const waveCtx = waveCanvas.getContext('2d', { alpha: true });
    if (waveCtx) {
      const renderer = new FluidWaveRenderer(11, 20);
      let simTime = 0.8;
      for (let i = 0; i < 16; i++) {
        simTime += 0.04;
        renderer.renderFrame(waveCtx, waveCanvas.width, waveCanvas.height, 0.04, simTime, ambientAudioSource, {
          withBackdrop: true,
          tone: 'cobalt',
          baseLiftRatio: 0.2,
          crestScale: qrConfig.fluidSmokeIntensity,
        });
      }
      ctx.drawImage(waveCanvas, 0, height - waveCanvas.height);
    }
  } else {
    const effectiveDither = resolveEffectiveQrDitherConfig(qrConfig, dashboardDitherConfig);
    const ditherCanvas = document.createElement('canvas');
    const field = executeGenerateTextureMatrix(width, height, effectiveDither);
    renderDitherFieldToCanvas(ditherCanvas, field, {
      config: effectiveDither,
      mode: 'dark',
      transparentBackground: false,
      dpr: 1,
    });
    ctx.drawImage(ditherCanvas, 0, 0);
  }

  const topVignette = ctx.createLinearGradient(0, 0, 0, height);
  topVignette.addColorStop(0, 'rgba(6, 9, 17, 0.55)');
  topVignette.addColorStop(0.5, 'rgba(6, 9, 17, 0.08)');
  topVignette.addColorStop(1, 'rgba(6, 9, 17, 0.48)');
  ctx.fillStyle = topVignette;
  ctx.fillRect(0, 0, width, height);

  const [mascotImg, brandImg] = await Promise.all([
    qrConfig.showMascot || qrConfig.logoMode === 'mascot'
      ? loadCanvasImage(GHOST_MASCOT_PNG_PATH)
      : Promise.resolve(null),
    qrConfig.logoMode === 'brand'
      ? loadCanvasImage(APP_PUBLIC_INFO.BRAND_ICON_PATH)
      : Promise.resolve(null),
  ]);

  let cursorY = 74;
  if (qrConfig.showMascot && mascotImg) {
    const mascotSize = 154;
    const mascotX = (width - mascotSize) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(59, 130, 246, 0.35)';
    ctx.shadowBlur = 28;
    ctx.drawImage(mascotImg, mascotX, cursorY, mascotSize, mascotSize);
    ctx.restore();
    cursorY += mascotSize + 24;
  } else {
    cursorY += 36;
  }

  if (qrConfig.showTitle) {
    const boxX = 88;
    const boxW = width - boxX * 2;
    ctx.save();
    ctx.font = '600 42px system-ui, -apple-system, sans-serif';
    const lines = wrapCenteredLines(ctx, interviewTitle, boxW - 72, 2);
    const boxH = lines.length * 54 + 52;

    ctx.fillStyle = 'rgba(10, 16, 30, 0.72)';
    ctx.beginPath();
    ctx.roundRect(boxX, cursorY, boxW, boxH, 28);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      const textY = cursorY + 26 + 27 + idx * 54;
      ctx.fillText(line, width / 2, textY);
    });
    ctx.restore();
    cursorY += boxH + 44;
  }

  const qrSize = 780;
  const qrX = (width - qrSize) / 2;
  const maxQrY = height - qrSize - 130;
  const qrY = Math.min(maxQrY, Math.max(cursorY, 360));

  const centerLogoImg =
    qrConfig.logoMode === 'brand'
      ? brandImg
      : qrConfig.logoMode === 'mascot'
        ? mascotImg
        : null;

  paintStyledQrToCanvas(ctx, { x: qrX, y: qrY, size: qrSize }, url, qrConfig, {
    logoImage: centerLogoImg,
  });

  ctx.save();
  ctx.font = '500 26px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(`${APP_PUBLIC_INFO.APP_NAME} · Pindai QR untuk mulai wawancara`, width / 2, height - 58);
  ctx.restore();

  const safeSlug = (slug || 'wawancara').replace(/[^a-zA-Z0-9_-]/g, '-');
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      triggerBlobDownload(blob, `qr-${safeSlug}.png`);
      resolve(true);
    }, 'image/png');
  });
}
