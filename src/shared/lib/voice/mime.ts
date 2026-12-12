import { RECORDER_MIME_CANDIDATES } from '@/shared/config';

const MIME_ALIAS_MAP: Record<string, string> = {
  'audio/mp3': 'audio/mpeg',
  'audio/x-mpeg': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/m4a': 'audio/mp4',
  'application/ogg': 'audio/ogg',
  'audio/x-flac': 'audio/flac',
};

export function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return RECORDER_MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export function baseMime(mime: string): string {
  const base = mime.split(';')[0]?.trim().toLowerCase();
  return base && base.length > 0 ? base : 'audio/webm';
}

export function canonicalizeAudioMime(mime: string): string {
  const normalized = baseMime(mime);
  return MIME_ALIAS_MAP[normalized] ?? normalized;
}

export function extensionForMime(mime: string): string {
  const base = canonicalizeAudioMime(mime);
  if (base === 'audio/mp4' || base === 'audio/x-m4a') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mpeg') return 'mp3';
  if (base === 'audio/wav') return 'wav';
  if (base === 'audio/flac') return 'flac';
  return 'webm';
}

function hasAsciiAt(bytes: Uint8Array, offset: number, token: string): boolean {
  if (bytes.length < offset + token.length) return false;
  for (let i = 0; i < token.length; i += 1) {
    if (bytes[offset + i] !== token.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Validates audio container/codec magic bytes so non-audio files cannot bypass MIME checks.
 */
export function detectAudioMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;

  // WAV: RIFF....WAVE
  if (bytes.length >= 12 && hasAsciiAt(bytes, 0, 'RIFF') && hasAsciiAt(bytes, 8, 'WAVE')) {
    return 'audio/wav';
  }
  // OGG / Opus: OggS
  if (hasAsciiAt(bytes, 0, 'OggS')) {
    return 'audio/ogg';
  }
  // MP3 with ID3 tag or MPEG-1/2 frame sync (0xFF + top 3 bits 111 + valid layer != 00)
  if (hasAsciiAt(bytes, 0, 'ID3')) {
    return 'audio/mpeg';
  }
  if (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0 && (bytes[1]! & 0x06) !== 0x00) {
    return 'audio/mpeg';
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'audio/webm';
  }
  // ISO BMFF / M4A / MP4: ftyp at byte offset 4
  if (bytes.length >= 12 && hasAsciiAt(bytes, 4, 'ftyp')) {
    return 'audio/mp4';
  }
  // FLAC: fLaC stream marker
  if (hasAsciiAt(bytes, 0, 'fLaC')) {
    return 'audio/flac';
  }

  return null;
}
