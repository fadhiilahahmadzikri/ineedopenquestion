import type { FlowchartEdgePattern, FlowchartOrientation } from '@/entities/interview';
import { MIME_TYPES } from '@/shared/config';
import { triggerBlobDownload } from '@/shared/lib/utils';
import {
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from '../model/builder';
import { FLOWCHART_EDGE_COLORS, resolveFlowchartEdgeColors } from '../model/interview-flowchart-colors';
import { PUML_KEYWORDS } from '../model/puml-contract';
import { sanitizeFlowchartFilename, wrapFlowchartTextLines } from './export-flowchart-image';
import { resolveExportNodeColors } from './node-color';

const PROMPT_WRAP_CHARS = 34;

function sanitizePlantUmlLabel(raw: string): string {
  return raw
    .replace(/"/g, '\u201D')
    .replace(/[<>]/g, (ch) => (ch === '<' ? '\u2039' : '\u203A'))
    .trim();
}

function sanitizePlantUmlSingleLine(raw: string): string {
  return sanitizePlantUmlLabel(raw).replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizeEdgeLabel(raw: string, fallback: string): string {
  const cleaned = sanitizePlantUmlSingleLine(raw).replace(/:/g, ' -').replace(/-->/g, '->');
  return cleaned || fallback;
}

function buildStateLabel(orderNumber: number, prompt: string): string {
  const safePrompt = sanitizePlantUmlLabel(prompt) || '(Pertanyaan belum ditulis)';
  const lines = wrapFlowchartTextLines(safePrompt, PROMPT_WRAP_CHARS);
  return [`${orderNumber}. ${lines[0]}`, ...lines.slice(1)].join('\\n');
}

function resolveUniqueChoiceId(questionId: string, usedIds: Set<string>): string {
  let candidate = `${questionId}_choice`;
  let suffix = 2;
  while (usedIds.has(candidate)) {
    candidate = `${questionId}_choice_${suffix}`;
    suffix += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function resolveTargetToken(
  targetId: string,
  validQuestionIds: ReadonlySet<string>,
): string | null {
  if (!targetId) return null;
  if (targetId === END_NODE_ID) return PUML_KEYWORDS.TERMINAL_NODE;
  return validQuestionIds.has(targetId) ? targetId : null;
}

function buildEdgeArrow(color: string, dashed: boolean): string {
  const safeHex = /^#[0-9a-f]{6}$/i.test(color.trim())
    ? color.trim()
    : FLOWCHART_EDGE_COLORS.next;
  return dashed ? `-[${safeHex},dashed]->` : `-[${safeHex}]->`;
}

function buildNodeDescription(question: BuilderQuestion, hasOutgoingConnection: boolean): string {
  const parts: string[] = [];
  if (question.type === 'binary') {
    parts.push('Pilihan');
  } else {
    parts.push(question.optional ? 'Suara (Opsional)' : 'Suara');
    parts.push(`Maks ${question.maxAnswerSeconds} dtk`);
  }
  if (question.disabled) parts.push('Nonaktif');
  if (!hasOutgoingConnection) parts.push('Belum terhubung');
  return parts.join(' \u00B7 ');
}

/**
 * Generates standard visual PlantUML flowchart syntax from the active canvas draft,
 * using authentic `<<choice>>` diamonds for binary branches, canvas orientation,
 * safe label sanitization, and color accents compatible with external PlantUML renderers.
 */
export function buildFlowchartPlantUmlString(
  draft: InterviewBuilderDraft,
  options?: {
    orientation?: FlowchartOrientation;
    edgePattern?: FlowchartEdgePattern;
  },
): string {
  const orientation = options?.orientation ?? draft.flowchartOrientation ?? 'horizontal';
  const edgePattern = options?.edgePattern ?? draft.flowchartEdgePattern ?? 'dashed';
  const dashedDefault = edgePattern === 'dashed';
  const edgeColors = resolveFlowchartEdgeColors(draft.flowchartEdgeColors);

  const lines: string[] = [PUML_KEYWORDS.STARTUML];
  const safeTitle = sanitizePlantUmlSingleLine(draft.title);
  if (safeTitle) {
    lines.push(`${PUML_KEYWORDS.TITLE_PREFIX}${safeTitle}`);
  }
  if (orientation === 'horizontal') {
    lines.push('left to right direction');
  }
  lines.push(
    'hide empty description',
    'skinparam shadowing false',
    'skinparam roundcorner 12',
    'skinparam state {',
    '  BackgroundColor #131926',
    '  BorderColor #475569',
    '  FontColor #F8FAFC',
    `  ArrowColor ${edgeColors.next}`,
    '  AttributeFontColor #94A3B8',
    '  AttributeFontSize 11',
    '}',
  );

  if (draft.questions.length === 0) {
    lines.push('', 'note "Belum ada pertanyaan pada alur ini." as empty_flow', PUML_KEYWORDS.ENDUML);
    return lines.join('\n');
  }

  const questionIds = new Set(draft.questions.map((q) => q.id));
  const usedIds = new Set(questionIds);
  const startId = resolveDraftStartId(draft);
  const choiceIdByQuestionId = new Map<string, string>();

  lines.push('');
  for (let i = 0; i < draft.questions.length; i += 1) {
    const q = draft.questions[i]!;
    const label = buildStateLabel(i + 1, q.prompt);
    const { cardFill } = resolveExportNodeColors(q.nodeColor, Boolean(q.disabled), q.type);
    lines.push(`state "${label}" as ${q.id} ${cardFill}`);

    const hasConnectedTarget =
      q.type === 'open'
        ? resolveTargetToken(q.next, questionIds) !== null
        : resolveTargetToken(q.positiveNext, questionIds) !== null ||
          resolveTargetToken(q.negativeNext, questionIds) !== null;
    lines.push(`${q.id} : ${buildNodeDescription(q, hasConnectedTarget)}`);

    if (q.type === 'binary' && hasConnectedTarget) {
      const choiceId = resolveUniqueChoiceId(q.id, usedIds);
      choiceIdByQuestionId.set(q.id, choiceId);
      lines.push(`state ${choiceId} <<choice>>`);
    }
  }

  lines.push('');
  if (questionIds.has(startId)) {
    lines.push(
      `${PUML_KEYWORDS.TERMINAL_NODE} ${buildEdgeArrow(edgeColors.start, dashedDefault)} ${startId}`,
    );
  }

  for (const q of draft.questions) {
    const isDashed = Boolean(q.disabled) || dashedDefault;
    if (q.type === 'open') {
      const target = resolveTargetToken(q.next, questionIds);
      if (target) {
        lines.push(`${q.id} ${buildEdgeArrow(edgeColors.next, isDashed)} ${target}`);
      }
      continue;
    }

    const posTarget = resolveTargetToken(q.positiveNext, questionIds);
    const negTarget = resolveTargetToken(q.negativeNext, questionIds);
    const choiceId = choiceIdByQuestionId.get(q.id);
    if (!choiceId || (!posTarget && !negTarget)) continue;

    lines.push(`${q.id} ${buildEdgeArrow(edgeColors.next, isDashed)} ${choiceId}`);
    if (posTarget) {
      const posLabel = sanitizeEdgeLabel(q.positiveLabel, 'Ya');
      lines.push(
        `${choiceId} ${buildEdgeArrow(edgeColors.positiveNext, isDashed)} ${posTarget} : ${posLabel}`,
      );
    }
    if (negTarget) {
      const negLabel = sanitizeEdgeLabel(q.negativeLabel, 'Tidak');
      lines.push(
        `${choiceId} ${buildEdgeArrow(edgeColors.negativeNext, isDashed)} ${negTarget} : ${negLabel}`,
      );
    }
  }

  lines.push(PUML_KEYWORDS.ENDUML);
  return lines.join('\n');
}

/**
 * Downloads the current Flowchart Studio diagram as a standard visual PlantUML (`.puml`) file.
 */
export function downloadFlowchartPuml(
  draft: InterviewBuilderDraft,
  options?: {
    orientation?: FlowchartOrientation;
    edgePattern?: FlowchartEdgePattern;
    filenameSlug?: string;
  },
): void {
  const puml = buildFlowchartPlantUmlString(draft, options);
  const blob = new Blob([puml], { type: MIME_TYPES.PLAIN_TEXT });
  const slugBase = options?.filenameSlug ?? (draft.slug || draft.title || 'wawancara');
  triggerBlobDownload(blob, `${sanitizeFlowchartFilename(slugBase)}-flowchart.puml`);
}
