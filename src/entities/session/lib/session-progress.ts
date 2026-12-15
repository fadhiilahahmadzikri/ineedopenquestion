import { deriveFlow, type ActiveAnswer, type InterviewDefinition } from '@/entities/interview/@x/session';
import {
  COMPLETED_SESSION_POSITION,
  LIVE_PRESENCE_CONFIG,
  type SessionQuestionPosition,
  type SessionStatus,
} from '@/shared/config';

/**
 * Extracts up to MAX_INITIALS uppercase characters from a respondent's display name.
 * Returns null for blank or punctuation-only values so callers can fall back to the
 * incognito glyph for anonymous respondents.
 */
export function extractRespondentInitials(name: string | null | undefined): string | null {
  if (!name) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;

  const letters = trimmed
    .split(/\s+/)
    .slice(0, LIVE_PRESENCE_CONFIG.MAX_INITIALS)
    .map((part) => Array.from(part).find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? '')
    .filter(Boolean)
    .join('');

  return letters.length > 0 ? letters : null;
}

/**
 * Resolves the canonical 1-based `#N` question position for a session using the same
 * definition ordinal (excluding `'end'` nodes) as the Flowchart, Question List, and Export views.
 */
export function resolveSessionQuestionPosition(input: {
  status: SessionStatus;
  definition: InterviewDefinition;
  activeAnswers: ActiveAnswer[];
}): SessionQuestionPosition {
  if (input.status === 'completed') {
    return COMPLETED_SESSION_POSITION;
  }

  const questionMetaById = new Map<string, { number: number; prompt: string }>();
  let ordinal = 0;
  for (const question of input.definition.questions) {
    if (question.type === 'end') continue;
    ordinal += 1;
    questionMetaById.set(question.id, { number: ordinal, prompt: question.prompt });
  }

  const flow = deriveFlow(input.definition, input.activeAnswers);
  if (flow.complete) {
    return {
      currentQuestionStage: 'review',
      currentQuestionNumber: null,
      currentQuestionId: null,
      currentQuestionPrompt: null,
    };
  }

  const meta = questionMetaById.get(flow.currentId);
  if (!meta) {
    throw new Error(`Unknown active question "${flow.currentId}" in interview definition.`);
  }

  return {
    currentQuestionStage: 'question',
    currentQuestionNumber: meta.number,
    currentQuestionId: flow.currentId,
    currentQuestionPrompt: meta.prompt,
  };
}
