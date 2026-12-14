import { INTERVIEW_QID_REGEX } from '@/entities/interview';
import {
  END_NODE_ID,
  resolveDraftStartId,
  type InterviewBuilderDraft,
} from './builder';
import {
  PUML_FIELD_BOUNDS_DOC,
  PUML_KEYWORDS,
  PUML_META_KEYS,
  PUML_STEREOTYPES,
} from './puml-contract';

function escapeQuotedPrompt(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
}

function escapeMetaValue(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '\\n');
}

function formatTargetToken(targetId: string): string {
  return targetId === END_NODE_ID ? PUML_KEYWORDS.TERMINAL_NODE : targetId;
}

/**
 * Serializes an editable InterviewBuilderDraft into clean, skinparam-free PlantUML state/flow code.
 * Audio URLs and SRT captions are intentionally omitted so round-trip AI editing preserves assets.
 */
export function draftToPuml(draft: InterviewBuilderDraft): string {
  const startId = resolveDraftStartId(draft);
  const lines: string[] = [PUML_KEYWORDS.STARTUML];

  if (draft.title.trim()) {
    lines.push(`${PUML_KEYWORDS.TITLE_PREFIX}${draft.title.trim().replace(/\r?\n/g, ' ')}`);
  }

  lines.push('');
  if (draft.questions.some((q) => q.id === startId)) {
    lines.push(`${PUML_KEYWORDS.TERMINAL_NODE} ${PUML_KEYWORDS.ARROW} ${startId}`);
    lines.push('');
  }

  for (const question of draft.questions) {
    const stereotype =
      question.type === 'binary' ? PUML_STEREOTYPES.BINARY : PUML_STEREOTYPES.OPEN;
    const escapedPrompt = escapeQuotedPrompt(question.prompt.trim() || '(Pertanyaan belum ditulis)');
    lines.push(`state "${escapedPrompt}" as ${question.id} <<${stereotype}>>`);

    const metaSegments: string[] = [];
    if (question.helper.trim()) {
      metaSegments.push(`${PUML_META_KEYS.HELPER}=${escapeMetaValue(question.helper.trim())}`);
    }
    if (question.type === 'open') {
      if (question.optional) {
        metaSegments.push(`${PUML_META_KEYS.OPTIONAL}=true`);
      }
      if (question.maxAnswerSeconds !== draft.defaultMaxAnswerSeconds) {
        metaSegments.push(`${PUML_META_KEYS.MAX}=${question.maxAnswerSeconds}s`);
      }
    }
    if (question.disabled) {
      metaSegments.push(`${PUML_META_KEYS.DISABLED}=true`);
    }
    if (question.promptMedia?.url?.trim()) {
      metaSegments.push(
        `${PUML_META_KEYS.MEDIA}=${escapeMetaValue(question.promptMedia.url.trim())}`,
      );
      if (question.promptMedia.kind && question.promptMedia.kind !== 'auto') {
        metaSegments.push(`${PUML_META_KEYS.MEDIA_KIND}=${question.promptMedia.kind}`);
      }
      if (question.promptMedia.orientation && question.promptMedia.orientation !== 'landscape') {
        metaSegments.push(`${PUML_META_KEYS.MEDIA_ORIENT}=${question.promptMedia.orientation}`);
      }
      if (question.promptMedia.autoRotate === false) {
        metaSegments.push(`${PUML_META_KEYS.MEDIA_ROTATE}=false`);
      }
      if (question.promptMedia.autoPlayAfterAudio === false) {
        metaSegments.push(`${PUML_META_KEYS.MEDIA_AUTOPLAY}=false`);
      }
    }
    if (metaSegments.length > 0) {
      lines.push(`${question.id} : ${metaSegments.join(' | ')}`);
    }
  }

  lines.push('');

  for (const question of draft.questions) {
    if (question.type === 'open') {
      lines.push(`${question.id} ${PUML_KEYWORDS.ARROW} ${formatTargetToken(question.next)}`);
      continue;
    }

    const posLabel = (question.positiveLabel.trim() || 'Ya').replace(/:/g, ' -').replace(/\r?\n/g, ' ');
    const negLabel = (question.negativeLabel.trim() || 'Tidak').replace(/:/g, ' -').replace(/\r?\n/g, ' ');
    lines.push(
      `${question.id} ${PUML_KEYWORDS.ARROW} ${formatTargetToken(question.positiveNext)} : ${posLabel}`,
    );
    lines.push(
      `${question.id} ${PUML_KEYWORDS.ARROW} ${formatTargetToken(question.negativeNext)} : ${negLabel}`,
    );
  }

  lines.push(PUML_KEYWORDS.ENDUML);
  return lines.join('\n');
}

/**
 * Generates an English instruction prompt + strict constraints + live PUML code
 * so an external AI agent can edit or expand the flow without breaking reconciliation.
 */
export function buildPumlAiPromptEn(draft: InterviewBuilderDraft): string {
  const pumlCode = draftToPuml(draft);
  const existingIds = draft.questions.map((q) => q.id).join(', ');

  return [
    'You are editing a voice interview flow represented in our strict canonical PlantUML (PUML) dialect.',
    'Follow EVERY rule below verbatim so the platform reconciliation engine accepts your output cleanly:',
    '',
    '1. FORMAT & ENVELOPE:',
    `   - Output ONLY raw PlantUML starting with "${PUML_KEYWORDS.STARTUML}" and ending with "${PUML_KEYWORDS.ENDUML}".`,
    '   - Do NOT wrap output in Markdown code fences (```), prose explanations, skinparam, partition, legend, if/else/endif, detach, or `:...;` activity syntax.',
    `   - Optional header: "title <Interview Title>" (max ${PUML_FIELD_BOUNDS_DOC.TITLE_MAX} chars).`,
    `   - Start edge (required, exactly one): "${PUML_KEYWORDS.TERMINAL_NODE} ${PUML_KEYWORDS.ARROW} <first_question_id>" (cannot point directly to ${PUML_KEYWORDS.TERMINAL_NODE}).`,
    '',
    '2. NODE DECLARATIONS (ORDER IN FILE = QUESTION ORDER IN LIST):',
    '   - Every question must use: state "<Prompt text>" as <id> <<open>> OR <<binary>>',
    `   - <id> must match regex ${INTERVIEW_QID_REGEX.source} (lowercase letters, digits, underscores; start with a letter; cannot be "${END_NODE_ID}").`,
    `   - Prompt text: ${PUML_FIELD_BOUNDS_DOC.PROMPT_MIN}..${PUML_FIELD_BOUNDS_DOC.PROMPT_MAX} chars (escape quotes as \\" and line breaks as \\n).`,
    `   - Question count: minimum 1 question, maximum ${PUML_FIELD_BOUNDS_DOC.QUESTIONS_MAX} questions.`,
    '   - Optional metadata line immediately under/referencing a node:',
    '       <id> : helper=<text> | optional=true | max=<seconds>s | disabled=true | media=<https_url> | mediaKind=auto|video|image|embed | mediaOrient=landscape|auto|portrait | mediaRotate=true|false | mediaAutoPlay=true|false',
    `     Constraints: helper max ${PUML_FIELD_BOUNDS_DOC.HELPER_MAX} chars; optional and max ONLY apply to <<open>> nodes (max integer ${PUML_FIELD_BOUNDS_DOC.MAX_ANSWER_SECONDS_MIN}..${PUML_FIELD_BOUNDS_DOC.MAX_ANSWER_SECONDS_MAX}s).`,
    '',
    '3. EDGES & DAG GRAPH RULES:',
    `   - Each <<open>> node MUST have exactly 1 outgoing transition WITHOUT a branch label: <id> ${PUML_KEYWORDS.ARROW} <target_id_or_[*]>`,
    `   - Each <<binary>> node MUST have exactly 2 outgoing transitions WITH branch labels (first = positive/top, second = negative/bottom):`,
    `       <id> ${PUML_KEYWORDS.ARROW} <target_id_or_[*]> : <Label (${PUML_FIELD_BOUNDS_DOC.BRANCH_LABEL_MIN}..${PUML_FIELD_BOUNDS_DOC.BRANCH_LABEL_MAX} chars)>`,
    `   - Use "${PUML_KEYWORDS.TERMINAL_NODE}" for the interview completion screen.`,
    '   - The graph MUST be a valid acyclic DAG: no cycles, no self-loops, every declared node reachable from [*], and every path terminates at [*].',
    '',
    '4. RECONCILIATION / ID PRESERVATION RULE:',
    `   - Existing IDs in the current draft: ${existingIds || '(none yet)'}.`,
    '   - Keep existing question <id>s unchanged whenever editing text, attributes, order, or branches so attached audio files and subtitles remain intact.',
    '   - Only invent new unique <id>s when adding brand-new questions, and remove an <id> only when intentionally deleting that question.',
    '',
    'CURRENT PLANTUML TO MODIFY:',
    pumlCode,
    '',
    'USER REQUEST:',
    '[Describe the questions, branches, or wording updates you want here]',
  ].join('\n');
}
