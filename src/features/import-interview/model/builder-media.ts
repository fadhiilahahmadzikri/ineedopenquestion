import {
  normalizePromptMediaConfig,
  type InterviewDefinition,
  type PromptMediaConfig,
  type Question,
} from '@/entities/interview';
import type { BuilderQuestion, InterviewBuilderDraft } from './builder';
import { extractSrtProvenance } from './builder-srt-provenance';

/**
 * Normalizes question `promptMedia` configuration cleanly without empty URL ghosts.
 */
export function resolveQuestionPromptMediaField(
  media?: Partial<PromptMediaConfig> | null,
): { promptMedia: PromptMediaConfig } | Record<string, never> {
  const normalized = normalizePromptMediaConfig(media);
  return normalized ? { promptMedia: normalized } : {};
}

/**
 * Merges incoming structural media attributes (e.g. from PUML or bulk link replacement)
 * while preserving already recorded post-media Beat 3 audio assets and reveal policy.
 */
export function preservePostMediaAudioAssets(
  nextMedia: Partial<PromptMediaConfig> | null | undefined,
  existingMedia: Partial<PromptMediaConfig> | null | undefined,
): PromptMediaConfig | undefined {
  if (!nextMedia?.url?.trim()) return undefined;
  const existingPostUrl = existingMedia?.postMediaAudioUrl?.trim();
  const nextPostUrl = nextMedia.postMediaAudioUrl?.trim();
  return normalizePromptMediaConfig({
    ...nextMedia,
    ...(!nextPostUrl && existingPostUrl
      ? {
          postMediaAudioUrl: existingPostUrl,
          ...(existingMedia?.postMediaAudioSrt
            ? { postMediaAudioSrt: existingMedia.postMediaAudioSrt }
            : {}),
          ...(existingMedia?.postMediaAudioCacheKey
            ? { postMediaAudioCacheKey: existingMedia.postMediaAudioCacheKey }
            : {}),
          ...(existingMedia?.postMediaAudioSrtSourceUrl
            ? { postMediaAudioSrtSourceUrl: existingMedia.postMediaAudioSrtSourceUrl }
            : {}),
          ...(existingMedia?.postMediaAudioSrtAudioSha256
            ? { postMediaAudioSrtAudioSha256: existingMedia.postMediaAudioSrtAudioSha256 }
            : {}),
          ...(existingMedia?.postMediaAudioSrtMeta
            ? { postMediaAudioSrtMeta: existingMedia.postMediaAudioSrtMeta }
            : {}),
        }
      : {}),
    ...(nextMedia.revealQuestionAfterMedia === undefined &&
    existingMedia?.revealQuestionAfterMedia !== undefined
      ? { revealQuestionAfterMedia: existingMedia.revealQuestionAfterMedia }
      : {}),
  });
}

/**
 * Maps a validated domain question into its editable builder draft item.
 */
export function domainQuestionToBuilderItem(
  q: Exclude<Question, { type: 'end' }>,
  defaultMaxAnswerSeconds: number,
  endId: string,
  canonicalEndNodeId: string,
): BuilderQuestion {
  const base = {
    id: q.id,
    prompt: q.prompt,
    helper: q.helper ?? '',
    promptAudioUrl: q.promptAudioUrl ?? '',
    ...(q.promptAudioSrt ? { promptAudioSrt: q.promptAudioSrt } : {}),
    ...(q.promptAudioCacheKey ? { promptAudioCacheKey: q.promptAudioCacheKey } : {}),
    ...(q.promptAudioSrt ? extractSrtProvenance(q) : {}),
    ...(q.disabled ? { disabled: true } : {}),
    ...(q.nodeColor ? { nodeColor: q.nodeColor } : {}),
    ...(q.nodeShape ? { nodeShape: q.nodeShape } : {}),
    ...resolveQuestionPromptMediaField(q.promptMedia),
  };

  if (q.type === 'open') {
    return {
      ...base,
      type: 'open',
      optional: Boolean(q.optional),
      ...(q.skepticismEnabled ? { skepticismEnabled: true } : {}),
      maxAnswerSeconds: q.maxAnswerSeconds ?? defaultMaxAnswerSeconds,
      next: q.next === endId ? canonicalEndNodeId : q.next,
    };
  }

  return {
    ...base,
    type: 'binary',
    positiveLabel: q.positive.label,
    positiveNext: q.positive.next === endId ? canonicalEndNodeId : q.positive.next,
    negativeLabel: q.negative.label,
    negativeNext: q.negative.next === endId ? canonicalEndNodeId : q.negative.next,
  };
}

/**
 * Maps an editable builder question back into canonical persisted interview JSON structure.
 */
export function builderItemToDomainQuestion(
  q: BuilderQuestion,
  draft: Pick<InterviewBuilderDraft, 'defaultMaxAnswerSeconds'>,
  mapTarget: (target: string) => string,
): Exclude<InterviewDefinition['questions'][number], { type: 'end' }> {
  const audioTrimmed = q.promptAudioUrl.trim();
  const srtTrimmed = q.promptAudioSrt?.trim() ?? '';
  const cacheKeyTrimmed = q.promptAudioCacheKey?.trim() ?? '';
  const nodeColorTrimmed = q.nodeColor?.trim();

  const shared = {
    id: q.id,
    prompt: q.prompt.trim(),
    ...(q.helper.trim() ? { helper: q.helper.trim() } : {}),
    ...(audioTrimmed ? { promptAudioUrl: audioTrimmed } : {}),
    ...(audioTrimmed && srtTrimmed ? { promptAudioSrt: srtTrimmed } : {}),
    ...(audioTrimmed && cacheKeyTrimmed ? { promptAudioCacheKey: cacheKeyTrimmed } : {}),
    ...(audioTrimmed && srtTrimmed ? extractSrtProvenance(q) : {}),
    ...(q.disabled ? { disabled: true } : {}),
    ...(nodeColorTrimmed ? { nodeColor: nodeColorTrimmed } : {}),
    ...(q.nodeShape ? { nodeShape: q.nodeShape } : {}),
    ...resolveQuestionPromptMediaField(q.promptMedia),
  };

  if (q.type === 'open') {
    return {
      ...shared,
      type: 'open',
      ...(q.optional ? { optional: true } : {}),
      ...(q.skepticismEnabled ? { skepticismEnabled: true } : {}),
      ...(q.maxAnswerSeconds !== draft.defaultMaxAnswerSeconds
        ? { maxAnswerSeconds: q.maxAnswerSeconds }
        : {}),
      next: mapTarget(q.next),
    };
  }

  return {
    ...shared,
    type: 'binary',
    positive: {
      label: q.positiveLabel.trim() || 'Ya',
      next: mapTarget(q.positiveNext),
    },
    negative: {
      label: q.negativeLabel.trim() || 'Tidak',
      next: mapTarget(q.negativeNext),
    },
  };
}
