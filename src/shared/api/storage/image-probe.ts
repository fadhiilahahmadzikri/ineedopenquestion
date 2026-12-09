import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

export type SupportedImageMime = 'image/webp' | 'image/jpeg' | 'image/png';

export interface ProbedImageInfo {
  mime: SupportedImageMime;
  width: number;
  height: number;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) >>> 0) +
    ((bytes[offset + 1] ?? 0) << 16) +
    ((bytes[offset + 2] ?? 0) << 8) +
    (bytes[offset + 3] ?? 0)
  );
}

function asciiTag(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(bytes[offset + i] ?? 0);
  }
  return out;
}

function probePng(bytes: Uint8Array): ProbedImageInfo | null {
  if (bytes.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i += 1) {
    if (bytes[i] !== sig[i]) return null;
  }
  if (asciiTag(bytes, 12, 4) !== 'IHDR') return null;
  const width = readUint32BE(bytes, 16);
  const height = readUint32BE(bytes, 20);
  if (width <= 0 || height <= 0) return null;
  return { mime: 'image/png', width, height };
}

function probeWebp(bytes: Uint8Array): Result<ProbedImageInfo, AppError> | null {
  if (bytes.length < 20) return null;
  if (asciiTag(bytes, 0, 4) !== 'RIFF' || asciiTag(bytes, 8, 4) !== 'WEBP') {
    return null;
  }

  const chunk = asciiTag(bytes, 12, 4);
  if (chunk === 'VP8 ' && bytes.length >= 30) {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      return err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Invalid WebP VP8 frame header.', 422));
    }
    const width = readUint16LE(bytes, 26) & 0x3fff;
    const height = readUint16LE(bytes, 28) & 0x3fff;
    return width > 0 && height > 0
      ? ok({ mime: 'image/webp', width, height })
      : err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Invalid WebP dimensions.', 422));
  }

  if (chunk === 'VP8L' && bytes.length >= 25) {
    if (bytes[20] !== 0x2f) {
      return err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Invalid WebP VP8L header.', 422));
    }
    const b0 = bytes[21] ?? 0;
    const b1 = bytes[22] ?? 0;
    const b2 = bytes[23] ?? 0;
    const b3 = bytes[24] ?? 0;
    const width = (b0 | ((b1 & 0x3f) << 8)) + 1;
    const height = ((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)) + 1;
    return ok({ mime: 'image/webp', width, height });
  }

  if (chunk === 'VP8X' && bytes.length >= 30) {
    const flags = bytes[20] ?? 0;
    if ((flags & 0x02) !== 0) {
      return err(appError(ERROR_CODES.BAD_MIME, 'Animated WebP images are not supported.', 415));
    }
    const width =
      1 + ((bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16));
    const height =
      1 + ((bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16));
    return ok({ mime: 'image/webp', width, height });
  }

  return err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Unsupported or truncated WebP container.', 422));
}

function isJpegSofMarker(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  );
}

function probeJpeg(bytes: Uint8Array): ProbedImageInfo | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return null;
  }

  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;
    const marker = bytes[offset] ?? 0;
    offset += 1;

    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      continue;
    }
    if (offset + 1 >= bytes.length) break;
    const segmentLen = readUint16BE(bytes, offset);
    if (segmentLen < 2) break;

    if (isJpegSofMarker(marker) && offset + 7 < bytes.length) {
      const height = readUint16BE(bytes, offset + 3);
      const width = readUint16BE(bytes, offset + 5);
      if (width > 0 && height > 0) {
        return { mime: 'image/jpeg', width, height };
      }
      return null;
    }
    offset += segmentLen;
  }

  return null;
}

/**
 * Validates binary image magic bytes and extracts true pixel dimensions without native image binaries.
 */
export function probeImageBinary(bytes: Uint8Array): Result<ProbedImageInfo, AppError> {
  if (bytes.length < 12) {
    return err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Uploaded image is empty or corrupted.', 422));
  }

  const webp = probeWebp(bytes);
  if (webp) return webp;

  const png = probePng(bytes);
  if (png) return ok(png);

  const jpeg = probeJpeg(bytes);
  if (jpeg) return ok(jpeg);

  const headerAscii = asciiTag(bytes, 0, Math.min(bytes.length, 32)).trim().toLowerCase();
  if (headerAscii.startsWith('gif8') || headerAscii.includes('<svg') || headerAscii.includes('<?xml')) {
    return err(
      appError(
        ERROR_CODES.BAD_MIME,
        'Unsupported image format. Only static WebP, JPEG, or PNG images are accepted.',
        415,
      ),
    );
  }

  return err(appError(ERROR_CODES.IMAGE_UNREADABLE, 'Unreadable or unsupported image payload.', 422));
}
