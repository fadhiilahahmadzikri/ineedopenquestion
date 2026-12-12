import { OPENING_GREETING_ID } from '@/shared/config';
import type { InterviewDefinition } from './schema';

export interface ResolvedInterviewMediaNode {
  id: string;
  prompt: string;
  promptAudioUrl?: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
}

/**
 * Resolves a spoken prompt/audio node from an interview definition across regular questions,
 * closing end screens, and the optional pre-question opening greeting.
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

  const question = definition.questions.find((item) => item.id === targetId);
  if (!question) return null;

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
