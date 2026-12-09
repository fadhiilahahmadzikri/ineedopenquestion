'use client';

import { SELFIE_MAX_EDGE_PX } from '@/shared/config';
import { computeCoverCropRect } from './crop-framing';

export interface EncodedSelfieCapture {
  blob: Blob;
  mime: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function captureVideoFrameAsBlob(
  video: HTMLVideoElement,
  targetAspect: number,
  maxEdgePx: number = SELFIE_MAX_EDGE_PX,
): Promise<EncodedSelfieCapture> {
  const srcWidth = video.videoWidth;
  const srcHeight = video.videoHeight;
  if (!srcWidth || !srcHeight) {
    throw new Error('Kamera belum siap menampilkan gambar.');
  }

  const rect = computeCoverCropRect({
    srcWidth,
    srcHeight,
    targetAspect,
    maxEdgePx,
  });

  const canvas = document.createElement('canvas');
  canvas.width = rect.destWidth;
  canvas.height = rect.destHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Kanvas browser tidak tersedia.');
  }

  ctx.drawImage(
    video,
    rect.cropX,
    rect.cropY,
    rect.cropW,
    rect.cropH,
    0,
    0,
    rect.destWidth,
    rect.destHeight,
  );

  // Safari iOS silently encodes PNG when passed 'image/webp'; check actual MIME and fallback to JPEG.
  const webpBlob = await canvasToBlobAsync(canvas, 'image/webp', 0.85);
  if (webpBlob && webpBlob.type === 'image/webp') {
    return {
      blob: webpBlob,
      mime: 'image/webp',
      width: rect.destWidth,
      height: rect.destHeight,
    };
  }

  const jpegBlob = await canvasToBlobAsync(canvas, 'image/jpeg', 0.85);
  if (jpegBlob && jpegBlob.size > 0) {
    return {
      blob: jpegBlob,
      mime: 'image/jpeg',
      width: rect.destWidth,
      height: rect.destHeight,
    };
  }

  throw new Error('Gagal mengompresi foto selfie.');
}
