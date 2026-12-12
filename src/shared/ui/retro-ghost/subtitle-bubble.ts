import {
  deriveCueWordsWithTimings,
  findActiveSrtCue,
  type SrtCue,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import type { ExternalGhostBubble } from './constants';

const INTER_CUE_BRIDGE_SEC = 0.85;

function findContinuousSubtitleCue(
  cues: readonly SrtCue[],
  currentTimeSec: number,
): SrtCue | null {
  const exact = findActiveSrtCue(cues, currentTimeSec);
  if (exact) return exact;
  if (cues.length === 0) return null;

  for (let i = cues.length - 1; i >= 0; i--) {
    const cue = cues[i]!;
    const nextStart = cues[i + 1]?.startSec ?? Number.POSITIVE_INFINITY;
    if (
      currentTimeSec >= cue.startSec &&
      currentTimeSec < nextStart &&
      currentTimeSec <= cue.endSec + INTER_CUE_BRIDGE_SEC
    ) {
      return cue;
    }
  }
  return null;
}

/**
 * Shared mapper turning active SRT cues (with kinetic word timing) or fallback prompt
 * text into a `RetroGhostMascot` subtitle bubble while audio is playing.
 */
export function buildGhostExternalBubble(params: {
  cues: readonly SrtCue[];
  currentTimeSec: number;
  irWords?: readonly TimedSrtWord[];
  fallbackText: string;
  isPlaying: boolean;
  requirePositiveClock?: boolean;
}): ExternalGhostBubble | null {
  const {
    cues,
    currentTimeSec,
    irWords,
    fallbackText,
    isPlaying,
    requirePositiveClock = false,
  } = params;
  if (!isPlaying) return null;
  if (requirePositiveClock && currentTimeSec <= 0) return null;

  if (cues.length > 0) {
    const cue = findContinuousSubtitleCue(cues, currentTimeSec);
    if (!cue) return null;
    return {
      id: cue.index,
      text: cue.text,
      cueStartSec: cue.startSec,
      cueEndSec: cue.endSec,
      words: deriveCueWordsWithTimings(cue, irWords),
      currentTimeSec,
    };
  }

  const cleanFallback = fallbackText.trim();
  return cleanFallback ? { id: 'fallback', text: cleanFallback } : null;
}
