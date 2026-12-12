import { extractPlainTextFromSrt } from '@/shared/lib/stt';

export function normalizeTranscriptPromptCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export interface TranscriptPromptComparison {
  plainTranscript: string;
  hasTranscript: boolean;
  isDifferent: boolean;
}

/**
 * Single authoritative evaluator comparing a prompt string against SRT spoken captions.
 * Shared by post-generation sync offers and inline label-opposite prompt actions.
 */
export function analyzeTranscriptPromptState(params: {
  prompt: string;
  srt?: string;
}): TranscriptPromptComparison {
  const plainTranscript = extractPlainTextFromSrt(params.srt ?? '').trim();
  if (!plainTranscript) {
    return { plainTranscript: '', hasTranscript: false, isDifferent: false };
  }
  const isDifferent =
    normalizeTranscriptPromptCompare(plainTranscript) !==
    normalizeTranscriptPromptCompare(params.prompt);
  return { plainTranscript, hasTranscript: true, isDifferent };
}
