import { OPENING_GREETING_ID, POST_MEDIA_AUDIO_ID_SUFFIX } from '@/shared/config';
import type { InterviewDefinition } from './schema';

export interface ResolvedInterviewMediaNode {
  id: string;
  prompt: string;
  promptAudioUrl?: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
}

/**
 * Builds the canonical composite audio node ID for post-media closing narration.
 * Preserves compatibility with `INTERVIEW_QID_REGEX` (`^[a-z][a-z0-9_]*$`).
 */
export function makePostMediaAudioId(questionId: string): string {
  return `${questionId}${POST_MEDIA_AUDIO_ID_SUFFIX}`;
}

/**
 * Parses a potentially composite media node ID into its base question ID and Beat 3 flag.
 */
export function parsePostMediaAudioId(rawId: string): {
  questionId: string;
  isPostMedia: boolean;
} {
  if (rawId.endsWith(POST_MEDIA_AUDIO_ID_SUFFIX) && rawId.length > POST_MEDIA_AUDIO_ID_SUFFIX.length) {
    return {
      questionId: rawId.slice(0, -POST_MEDIA_AUDIO_ID_SUFFIX.length),
      isPostMedia: true,
    };
  }
  return { questionId: rawId, isPostMedia: false };
}

/**
 * Resolves a spoken prompt/audio node from an interview definition across regular questions,
 * post-media closing audio nodes, closing end screens, and the optional pre-question greeting.
 */
export function resolveInterviewMediaNode(
  definition: InterviewDefinition,
  targetId: string,
): ResolvedInterviewMediaNode | null {
  if (targetId === OPENING_GREETING_ID) {
    const opening = definition.settings.opening;
    if (!opening?.enabled) return null;
    return {
      id: OPENING_GREETING_ID,
      prompt: opening.message?.trim() || opening.title?.trim() || '',
      promptAudioUrl: opening.promptAudioUrl,
      promptAudioSrt: opening.promptAudioSrt,
      promptAudioCacheKey: opening.promptAudioCacheKey,
    };
  }

  const parsed = parsePostMediaAudioId(targetId);
  const question = definition.questions.find((item) => item.id === parsed.questionId);
  if (!question) return null;

  if (parsed.isPostMedia) {
    if (question.type === 'end' || !question.promptMedia) {
      return null;
    }
    return {
      id: targetId,
      prompt: question.prompt,
      promptAudioUrl: question.promptMedia.postMediaAudioUrl,
      promptAudioSrt: question.promptMedia.postMediaAudioSrt,
      promptAudioCacheKey: question.promptMedia.postMediaAudioCacheKey,
    };
  }

  if (question.type === 'end') {
    return {
      id: question.id,
      prompt: question.message,
      promptAudioUrl: question.promptAudioUrl,
      promptAudioSrt: question.promptAudioSrt,
      promptAudioCacheKey: question.promptAudioCacheKey,
    };
  }

  return {
    id: question.id,
    prompt: question.prompt,
    promptAudioUrl: question.promptAudioUrl,
    promptAudioSrt: question.promptAudioSrt,
    promptAudioCacheKey: question.promptAudioCacheKey,
  };
}
