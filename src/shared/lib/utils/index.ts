export { cn } from 'cn';
import { COUNTER_BADGE_LIMITS } from '@/shared/config';

export interface CounterBadgeSummary {
  count: number;
  displayCount: string | null;
  maxCount: number;
  isCapped: boolean;
}

/**
 * Formats a non-negative integer into WhatsApp-style capped counter metadata (`1`..`99`, `99+`).
 * Returns `displayCount: null` when the count is zero or invalid.
 */
export function formatCounterBadge(
  count: number,
  maxCount: number = COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT,
): CounterBadgeSummary {
  const safeMax = Number.isFinite(maxCount)
    ? Math.max(1, Math.floor(maxCount))
    : COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT;
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (safeCount <= 0) {
    return {
      count: 0,
      displayCount: null,
      maxCount: safeMax,
      isCapped: false,
    };
  }
  const isCapped = safeCount > safeMax;
  return {
    count: safeCount,
    displayCount: isCapped ? `${safeMax}+` : String(safeCount),
    maxCount: safeMax,
    isCapped,
  };
}

export function formatDurationMmSs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats remaining answer duration in the appropriate human scale:
 * - `<= 60` seconds -> seconds (`detik lagi` / `sec left`)
 * - `61..3599` seconds -> minutes (`1,5 menit lagi` / `1.5 min left`)
 * - `>= 3600` seconds -> hours (`1,5 jam lagi` / `1.5 hr left`)
 */
export function formatRemainingDurationLabel(remainingMs: number, locale: string): string {
  const isEn = locale.toLowerCase().startsWith('en');
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const numberLocale = isEn ? 'en-US' : 'id-ID';
  const formatDecimal = (value: number) =>
    new Intl.NumberFormat(numberLocale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value);

  if (totalSeconds >= 3600) {
    const hours = formatDecimal(Math.ceil((totalSeconds / 3600) * 10) / 10);
    return isEn ? `${hours} hr left` : `${hours} jam lagi`;
  }
  if (totalSeconds > 60) {
    const minutes = formatDecimal(
      Math.min(59.9, Math.max(1.1, Math.ceil((totalSeconds / 60) * 10) / 10)),
    );
    return isEn ? `${minutes} min left` : `${minutes} menit lagi`;
  }
  return isEn ? `${totalSeconds} sec left` : `${totalSeconds} detik lagi`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const scaled = bytes / 1024 ** exp;
  return `${scaled >= 10 || exp === 0 ? scaled.toFixed(0) : scaled.toFixed(2)} ${units[exp]}`;
}

/**
 * Ensures unfilled sample placeholders carry an explicit "Contoh:" prefix
 * so users distinguish empty example hints from calm unfocused filled values.
 */
export function formatExamplePlaceholder(sample: string): string {
  const trimmed = sample.trim();
  if (!trimmed) return '';
  if (/^contoh\s*:/i.test(trimmed)) return trimmed;
  return `Contoh: ${trimmed}`;
}

export {
  compressFilesToZipBlob,
  triggerBlobDownload,
  triggerJsonDownload,
  triggerUrlDownload,
} from './download';
export {
  acquireWebglContext,
  bindWebglContextLifecycle,
  compileWebglProgram,
  createQuadWebglProgram,
  disposeQuadWebglProgram,
  disposeWebglProgram,
  isWebglContextLost,
  type CompileWebglProgramOptions,
  type CompiledWebglProgram,
  type CreateQuadWebglProgramOptions,
  type WebglContextId,
  type WebglContextLifecycleHandlers,
  type WebglQuadResources,
} from './webgl';
