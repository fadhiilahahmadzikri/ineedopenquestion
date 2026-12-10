import { deriveCueWordsWithTimings, findActiveSrtCue, type SrtCue } from '@/shared/lib/stt';
import type { ExternalGhostBubble } from './constants';

/**
 * Shared mapper turning active SRT cues (with kinetic word timing) or fallback prompt
 * text into a `RetroGhostMascot` subtitle bubble while audio is playing.
 */
export function buildGhostExternalBubble(params: {
  cues: readonly SrtCue[];
  currentTimeSec: number;
  fallbackText: string;
  isPlaying: boolean;
  requirePositiveClock?: boolean;
}): ExternalGhostBubble | null {
  const { cues, currentTimeSec, fallbackText, isPlaying, requirePositiveClock = false } = params;
  if (!isPlaying) return null;
  if (requirePositiveClock && currentTimeSec <= 0) return null;

  if (cues.length > 0) {
    const cue = findActiveSrtCue(cues, currentTimeSec);
    if (!cue) return null;
    return {
      id: cue.index,
      text: cue.text,
      cueStartSec: cue.startSec,
      cueEndSec: cue.endSec,
      words: deriveCueWordsWithTimings(cue),
      currentTimeSec,
    };
  }

  const cleanFallback = fallbackText.trim();
  return cleanFallback ? { id: 'fallback', text: cleanFallback } : null;
}
