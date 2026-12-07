import { RECORDER_MIME_CANDIDATES } from '@/shared/config';

export function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return RECORDER_MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export function baseMime(mime: string): string {
  const base = mime.split(';')[0]?.trim();
  return base && base.length > 0 ? base : 'audio/webm';
}

export function extensionForMime(mime: string): string {
  const base = baseMime(mime);
  if (base === 'audio/mp4' || base === 'audio/x-m4a') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mpeg') return 'mp3';
  if (base === 'audio/wav') return 'wav';
  return 'webm';
}
