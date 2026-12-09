import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';
import { probeImageBinary } from './image-probe';

function buildMinimalPng(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function buildMinimalWebpVp8(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(30);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  bytes.set([0x56, 0x50, 0x38, 0x20], 12); // 'VP8 '
  bytes[23] = 0x9d;
  bytes[24] = 0x01;
  bytes[25] = 0x2a;
  const view = new DataView(bytes.buffer);
  view.setUint16(26, width & 0x3fff, true);
  view.setUint16(28, height & 0x3fff, true);
  return bytes;
}

function buildMinimalJpeg(width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xc0, // SOF0
    0x00, 0x0b, // segment len = 11
    0x08, // precision
    (height >> 8) & 0xff,
    height & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    0x03, // components
    0xff, 0xd9, // EOI
  ]);
}

describe('probeImageBinary', () => {
  it('detects PNG, JPEG, and WebP dimensions from magic headers', () => {
    expect(probeImageBinary(buildMinimalPng(640, 480))).toEqual({
      ok: true,
      value: { mime: 'image/png', width: 640, height: 480 },
    });
    expect(probeImageBinary(buildMinimalWebpVp8(720, 720))).toEqual({
      ok: true,
      value: { mime: 'image/webp', width: 720, height: 720 },
    });
    expect(probeImageBinary(buildMinimalJpeg(1080, 720))).toEqual({
      ok: true,
      value: { mime: 'image/jpeg', width: 1080, height: 720 },
    });
  });

  it('rejects disguised SVG with BAD_MIME and corrupted bytes with IMAGE_UNREADABLE', () => {
    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const svgRes = probeImageBinary(svgBytes);

    expect(svgRes.ok).toBe(false);
    if (!svgRes.ok) {
      expect(svgRes.error.code).toBe(ERROR_CODES.BAD_MIME);
      expect(svgRes.error.status).toBe(415);
    }

    const junkBytes = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b]);
    const junkRes = probeImageBinary(junkBytes);
    expect(junkRes.ok).toBe(false);
    if (!junkRes.ok) {
      expect(junkRes.error.code).toBe(ERROR_CODES.IMAGE_UNREADABLE);
      expect(junkRes.error.status).toBe(422);
    }
  });
});
