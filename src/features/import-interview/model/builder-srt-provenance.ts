import { makePostMediaAudioId } from '@/entities/interview';
import type { PromptAudioSrtMeta } from '@/shared/config';
import type { BuilderQuestion } from './builder';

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

export interface BulkAudioSrtTrack {
  targetId: string;
  baseQuestionId: string;
  isPostMedia: boolean;
  questionNumber: number;
  promptHint: string;
  displayPrompt: string;
  audioUrl: string;
  hasSrt: boolean;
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

/**
 * Collects all audio-backed SRT generation targets across primary question narrations
 * and optional Beat 3 post-media closing audio attachments.
 */
export function collectBulkAudioSrtTracks(
  questions: readonly BuilderQuestion[],
): BulkAudioSrtTrack[] {
  const tracks: BulkAudioSrtTrack[] = [];
  questions.forEach((q, idx) => {
    const qNumber = idx + 1;
    const basePrompt = q.prompt.trim();
    if (q.promptAudioUrl.trim()) {
      tracks.push({
        targetId: q.id,
        baseQuestionId: q.id,
        isPostMedia: false,
        questionNumber: qNumber,
        promptHint: basePrompt,
        displayPrompt: basePrompt,
        audioUrl: q.promptAudioUrl.trim(),
        hasSrt: Boolean(q.promptAudioSrt?.trim()),
        sourceUrl: q.promptAudioSrtSourceUrl,
        audioSha256: q.promptAudioSrtAudioSha256,
        srtMeta: q.promptAudioSrtMeta,
      });
    }
    const postUrl = q.promptMedia?.url?.trim() ? (q.promptMedia.postMediaAudioUrl?.trim() ?? '') : '';
    if (postUrl) {
      tracks.push({
        targetId: makePostMediaAudioId(q.id),
        baseQuestionId: q.id,
        isPostMedia: true,
        questionNumber: qNumber,
        promptHint: basePrompt,
        displayPrompt: `${basePrompt || '(Tanpa teks)'} (Penutup Media)`,
        audioUrl: postUrl,
        hasSrt: Boolean(q.promptMedia?.postMediaAudioSrt?.trim()),
        sourceUrl: q.promptMedia?.postMediaAudioSrtSourceUrl,
        audioSha256: q.promptMedia?.postMediaAudioSrtAudioSha256,
        srtMeta: q.promptMedia?.postMediaAudioSrtMeta,
      });
    }
  });
  return tracks;
}

/**
 * Applies a generated SRT result to either a question's primary narration or its Beat 3 closing audio.
 */
export function applyTrackSrtToQuestion(
  question: BuilderQuestion,
  isPostMedia: boolean,
  next: GeneratedSrtPayload,
): BuilderQuestion {
  if (!isPostMedia) {
    return {
      ...question,
      ...buildQuestionSrtUpdatePatch(next),
    };
  }
  if (!question.promptMedia) return question;
  return {
    ...question,
    promptMedia: {
      ...question.promptMedia,
      postMediaAudioSrt: next.srt,
      ...(next.cacheKey ? { postMediaAudioCacheKey: next.cacheKey } : {}),
      ...(next.sourceUrl ? { postMediaAudioSrtSourceUrl: next.sourceUrl } : {}),
      ...(next.audioSha256 ? { postMediaAudioSrtAudioSha256: next.audioSha256 } : {}),
      ...(next.srtMeta ? { postMediaAudioSrtMeta: next.srtMeta } : {}),
    },
  };
}
