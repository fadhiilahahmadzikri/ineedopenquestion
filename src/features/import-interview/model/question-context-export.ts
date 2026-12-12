import type { FlowchartNodePositions } from '@/entities/interview';
import { extractPlainTextFromSrt } from '@/shared/lib/stt';
import {
  formatQuestionTargetLabel,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';

export type QuestionCopyContextDraft = Pick<
  InterviewBuilderDraft,
  'slug' | 'title' | 'locale' | 'startId' | 'flowchartPositions'
>;

export interface QuestionFullContextPayload {
  interview: {
    id: string | null;
    slug: string | null;
    title: string | null;
    locale: 'id-ID' | 'en-US' | null;
  };
  positionInList: {
    orderNumber: number;
    totalQuestions: number;
    isStartQuestion: boolean;
  };
  question: BuilderQuestion;
  routing: {
    incomingFrom: Array<{
      sourceId: string;
      sourceType: 'start' | 'open_next' | 'binary_positive' | 'binary_negative';
      sourceLabel: string;
    }>;
    outgoing:
      | {
          mode: 'open';
          nextTargetId: string;
          nextTargetLabel: string;
        }
      | {
          mode: 'binary';
          positive: { label: string; targetId: string; targetLabel: string };
          negative: { label: string; targetId: string; targetLabel: string };
        };
  };
  audio: {
    hasAudio: boolean;
    promptAudioUrl: string;
    promptAudioSrt: string;
    promptAudioCacheKey: string;
    transcriptPlainText: string;
  };
  flowchart: {
    nodeColor: string | null;
    nodeShape: string | null;
    position: FlowchartNodePositions[string] | null;
  };
  validationErrors: Record<string, string>;
}

const QUESTION_ERROR_FIELDS = [
  'prompt',
  'promptAudioUrl',
  'next',
  'helper',
  'maxAnswerSeconds',
  'positiveLabel',
  'positiveNext',
  'negativeLabel',
  'negativeNext',
] as const;

/**
 * Captures the complete data record and relational context of a single question
 * (all domain properties, routing incoming/outgoing edges, canvas node metadata,
 * audio/SRT state, and active validation errors) as pretty-printed JSON.
 */
export function buildQuestionFullContextJson(params: {
  question: BuilderQuestion;
  index: number;
  questions: readonly BuilderQuestion[];
  interviewId?: string;
  draftContext?: QuestionCopyContextDraft;
  flowchartPositions?: FlowchartNodePositions;
  getError?: (path: string) => string | undefined;
}): string {
  const { question, index, questions, interviewId, draftContext, getError } = params;
  const startId = resolveDraftStartId({ startId: draftContext?.startId, questions: [...questions] });
  const positions = params.flowchartPositions ?? draftContext?.flowchartPositions;

  const incomingFrom: QuestionFullContextPayload['routing']['incomingFrom'] = [];
  if (startId === question.id) {
    incomingFrom.push({
      sourceId: 'MULAI',
      sourceType: 'start',
      sourceLabel: 'Titik mulai wawancara',
    });
  }
  questions.forEach((candidate, candidateIdx) => {
    const label = `#${candidateIdx + 1} ${candidate.prompt.trim() || candidate.id}`;
    if (candidate.type === 'open') {
      if (candidate.next === question.id) {
        incomingFrom.push({ sourceId: candidate.id, sourceType: 'open_next', sourceLabel: label });
      }
      return;
    }
    if (candidate.positiveNext === question.id) {
      incomingFrom.push({
        sourceId: candidate.id,
        sourceType: 'binary_positive',
        sourceLabel: `${label} (${candidate.positiveLabel})`,
      });
    }
    if (candidate.negativeNext === question.id) {
      incomingFrom.push({
        sourceId: candidate.id,
        sourceType: 'binary_negative',
        sourceLabel: `${label} (${candidate.negativeLabel})`,
      });
    }
  });

  const targetLabel = (targetId: string) => formatQuestionTargetLabel([...questions], targetId);
  const outgoing: QuestionFullContextPayload['routing']['outgoing'] =
    question.type === 'open'
      ? {
          mode: 'open',
          nextTargetId: question.next,
          nextTargetLabel: targetLabel(question.next),
        }
      : {
          mode: 'binary',
          positive: {
            label: question.positiveLabel,
            targetId: question.positiveNext,
            targetLabel: targetLabel(question.positiveNext),
          },
          negative: {
            label: question.negativeLabel,
            targetId: question.negativeNext,
            targetLabel: targetLabel(question.negativeNext),
          },
        };

  const validationErrors: Record<string, string> = {};
  if (getError) {
    for (const field of QUESTION_ERROR_FIELDS) {
      const msg = getError(`questions.${index}.${field}`);
      if (msg) validationErrors[field] = msg;
    }
  }

  const rawSrt = question.promptAudioSrt ?? '';
  const payload: QuestionFullContextPayload = {
    interview: {
      id: interviewId ?? null,
      slug: draftContext?.slug?.trim() || null,
      title: draftContext?.title?.trim() || null,
      locale: draftContext?.locale ?? null,
    },
    positionInList: {
      orderNumber: index + 1,
      totalQuestions: questions.length,
      isStartQuestion: startId === question.id,
    },
    question: { ...question },
    routing: {
      incomingFrom,
      outgoing,
    },
    audio: {
      hasAudio: Boolean(question.promptAudioUrl.trim()),
      promptAudioUrl: question.promptAudioUrl,
      promptAudioSrt: rawSrt,
      promptAudioCacheKey: question.promptAudioCacheKey ?? '',
      transcriptPlainText: rawSrt ? extractPlainTextFromSrt(rawSrt).trim() : '',
    },
    flowchart: {
      nodeColor: question.nodeColor ?? null,
      nodeShape: question.nodeShape ?? null,
      position: positions?.[question.id] ?? null,
    },
    validationErrors,
  };

  return JSON.stringify(payload, null, 2);
}
