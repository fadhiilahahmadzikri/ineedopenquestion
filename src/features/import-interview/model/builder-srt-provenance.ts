import type { PromptAudioSrtMeta } from '@/shared/config';

export interface PromptAudioSrtProvenanceFields {
  promptAudioSrtSourceUrl?: string;
  promptAudioSrtAudioSha256?: string;
  promptAudioSrtMeta?: PromptAudioSrtMeta;
}

export interface GeneratedSrtPayload {
  srt: string;
  cacheKey?: string;
  sourceUrl?: string;
  audioSha256?: string;
  srtMeta?: PromptAudioSrtMeta;
}

export function extractSrtProvenance(
  node?: PromptAudioSrtProvenanceFields | null,
): PromptAudioSrtProvenanceFields {
  if (!node) return {};
  return {
    ...(node.promptAudioSrtSourceUrl ? { promptAudioSrtSourceUrl: node.promptAudioSrtSourceUrl } : {}),
    ...(node.promptAudioSrtAudioSha256
      ? { promptAudioSrtAudioSha256: node.promptAudioSrtAudioSha256 }
      : {}),
    ...(node.promptAudioSrtMeta ? { promptAudioSrtMeta: node.promptAudioSrtMeta } : {}),
  };
}

export function buildQuestionSrtUpdatePatch(next: GeneratedSrtPayload) {
  return {
    promptAudioSrt: next.srt,
    ...(next.cacheKey ? { promptAudioCacheKey: next.cacheKey } : {}),
    ...(next.sourceUrl ? { promptAudioSrtSourceUrl: next.sourceUrl } : {}),
    ...(next.audioSha256 ? { promptAudioSrtAudioSha256: next.audioSha256 } : {}),
    ...(next.srtMeta ? { promptAudioSrtMeta: next.srtMeta } : {}),
  };
}

export function clearQuestionSrtProvenancePatch() {
  return {
    promptAudioSrt: '',
    promptAudioCacheKey: '',
    promptAudioSrtSourceUrl: undefined,
    promptAudioSrtAudioSha256: undefined,
    promptAudioSrtMeta: undefined,
  };
}
