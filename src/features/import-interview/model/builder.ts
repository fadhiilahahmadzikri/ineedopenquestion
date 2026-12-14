import {
  AUDIO_DEFAULT_MAX_SECONDS,
  DEFAULT_CONSENT_VERSION,
  DEFAULT_RETENTION_DAYS,
} from '@/shared/config';
import {
  estimateInterviewMinutes,
  resolveOpenInputMode,
  resolveSkepticismMode,
  type FlowchartArrowStyle,
  type FlowchartEdgeColorsConfig,
  type FlowchartEdgePattern,
  type FlowchartNodePositions,
  type FlowchartNodeShape,
  type FlowchartOrientation,
  type InterviewDefinition,
  type OpenAnswerInputMode,
  type Question,
  type SelfieAspectRatio,
  type SelfieMode,
  type SkepticismMode,
} from '@/entities/interview';
import { previewEstimatedMinutes, validateBuilderDraftHuman } from './builder-validation';
import {
  extractSrtProvenance,
  type PromptAudioSrtProvenanceFields,
} from './builder-srt-provenance';
import {
  END_NODE_ID,
  collectSessionEditedQuestionIds,
  countInterviewBuilderUnsavedChanges,
  formatQuestionTargetLabel,
  nextAvailableQuestionId,
  normalizeFlowchartEdgeColors,
  normalizeFlowchartPositions,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  removeBuilderQuestionsByIds,
  withQuestionActiveState,
} from './builder-mutations';

export {
  END_NODE_ID,
  collectSessionEditedQuestionIds,
  countInterviewBuilderUnsavedChanges,
  formatQuestionTargetLabel,
  nextAvailableQuestionId,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  removeBuilderQuestionsByIds,
  withQuestionActiveState,
};

export interface BuilderOpenQuestion extends PromptAudioSrtProvenanceFields {
  id: string;
  type: 'open';
  prompt: string;
  helper: string;
  promptAudioUrl: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
  disabled?: boolean;
  nodeColor?: string;
  nodeShape?: FlowchartNodeShape;
  optional: boolean;
  skepticismEnabled?: boolean;
  maxAnswerSeconds: number;
  next: string;
}

export interface BuilderBinaryQuestion extends PromptAudioSrtProvenanceFields {
  id: string;
  type: 'binary';
  prompt: string;
  helper: string;
  promptAudioUrl: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
  disabled?: boolean;
  nodeColor?: string;
  nodeShape?: FlowchartNodeShape;
  positiveLabel: string;
  positiveNext: string;
  negativeLabel: string;
  negativeNext: string;
}

export type BuilderQuestion = BuilderOpenQuestion | BuilderBinaryQuestion;

export interface InterviewBuilderDraft {
  slug: string;
  title: string;
  description: string;
  locale: 'id-ID' | 'en-US';
  durationMode: 'auto' | 'manual';
  manualMinutes: number;
  collectRespondentName: boolean;
  collectRespondentAge: boolean;
  openingEnabled: boolean;
  openingTitle: string;
  openingMessage: string;
  openingAudioUrl: string;
  openingAudioSrt?: string;
  openingAudioCacheKey?: string;
  consentVersion: string;
  consentTitle: string;
  consentBody: string;
  defaultMaxAnswerSeconds: number;
  retentionDays: number;
  perAnswerConfirm: boolean;
  finalReview: boolean;
  skepticismMode: SkepticismMode;
  openInputMode: OpenAnswerInputMode;
  selfieMode: SelfieMode;
  selfieAspectRatio: SelfieAspectRatio;
  selfieCustomWidth: number;
  selfieCustomHeight: number;
  flowchartEdgeColors?: FlowchartEdgeColorsConfig;
  flowchartOrientation?: FlowchartOrientation;
  flowchartArrowStyle?: FlowchartArrowStyle;
  flowchartEdgePattern?: FlowchartEdgePattern;
  flowchartAnimateEdges?: boolean;
  flowchartHighlightWidth?: number;
  flowchartPositions?: FlowchartNodePositions;
  startId?: string;
  endId: string;
  endTitle: string;
  endMessage: string;
  endAudioUrl: string;
  endAudioSrt?: string;
  endAudioCacheKey?: string;
  endActionLabel: string;
  endActionUrl: string;
  questions: BuilderQuestion[];
}

export function sanitizeSlugTyping(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 60);
}

export function slugifyTitle(title: string): string {
  const normalized = sanitizeSlugTyping(title).replace(/-+$/g, '');
  return normalized.length >= 2 ? normalized : 'wawancara-baru';
}

export function createEmptyBuilderDraft(): InterviewBuilderDraft {
  return {
    slug: '',
    title: '',
    description: '',
    locale: 'id-ID',
    durationMode: 'auto',
    manualMinutes: 3,
    collectRespondentName: false,
    collectRespondentAge: false,
    openingEnabled: false,
    openingTitle: '',
    openingMessage: '',
    openingAudioUrl: '',
    consentVersion: DEFAULT_CONSENT_VERSION,
    consentTitle: 'Sebelum kita mulai',
    consentBody:
      'Suara dan jawaban Anda direkam untuk membantu tim kami memahami masukan Anda dengan lebih baik.',
    defaultMaxAnswerSeconds: AUDIO_DEFAULT_MAX_SECONDS,
    retentionDays: DEFAULT_RETENTION_DAYS,
    perAnswerConfirm: true,
    finalReview: true,
    skepticismMode: 'global',
    openInputMode: 'voice_only',
    selfieMode: 'disabled',
    selfieAspectRatio: '1:1',
    selfieCustomWidth: 3,
    selfieCustomHeight: 4,
    endId: END_NODE_ID,
    endTitle: 'Terima kasih!',
    endMessage: 'Semua jawaban Anda sudah tersimpan dengan aman.',
    endAudioUrl: '',
    endActionLabel: '',
    endActionUrl: '',
    questions: [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Boleh perkenalkan nama atau panggilan Anda terlebih dahulu?',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Ceritakan pengalaman atau pendapat Anda mengenai topik ini.',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: AUDIO_DEFAULT_MAX_SECONDS,
        next: END_NODE_ID,
      },
    ],
  };
}

export function definitionToBuilderDraft(def: InterviewDefinition): InterviewBuilderDraft {
  const endNode = def.questions.find((q) => q.type === 'end');
  const endId = endNode?.id ?? END_NODE_ID;
  const nonEndQuestions = def.questions.filter((q) => q.type !== 'end');

  const mapped: BuilderQuestion[] = nonEndQuestions.map((q) => {
    if (q.type === 'open') {
      return {
        id: q.id,
        type: 'open',
        prompt: q.prompt,
        helper: q.helper ?? '',
        promptAudioUrl: q.promptAudioUrl ?? '',
        ...(q.promptAudioSrt ? { promptAudioSrt: q.promptAudioSrt } : {}),
        ...(q.promptAudioCacheKey ? { promptAudioCacheKey: q.promptAudioCacheKey } : {}),
        ...(q.promptAudioSrt ? extractSrtProvenance(q) : {}),
        ...(q.disabled ? { disabled: true } : {}),
        ...(q.nodeColor ? { nodeColor: q.nodeColor } : {}),
        ...(q.nodeShape ? { nodeShape: q.nodeShape } : {}),
        optional: Boolean(q.optional),
        ...(q.skepticismEnabled ? { skepticismEnabled: true } : {}),
        maxAnswerSeconds: q.maxAnswerSeconds ?? def.settings.maxAnswerSeconds,
        next: q.next === endId ? END_NODE_ID : q.next,
      };
    }
    return {
      id: q.id,
      type: 'binary',
      prompt: q.prompt,
      helper: q.helper ?? '',
      promptAudioUrl: q.promptAudioUrl ?? '',
      ...(q.promptAudioSrt ? { promptAudioSrt: q.promptAudioSrt } : {}),
      ...(q.promptAudioCacheKey ? { promptAudioCacheKey: q.promptAudioCacheKey } : {}),
      ...(q.promptAudioSrt ? extractSrtProvenance(q) : {}),
      ...(q.disabled ? { disabled: true } : {}),
      ...(q.nodeColor ? { nodeColor: q.nodeColor } : {}),
      ...(q.nodeShape ? { nodeShape: q.nodeShape } : {}),
      positiveLabel: q.positive.label,
      positiveNext: q.positive.next === endId ? END_NODE_ID : q.positive.next,
      negativeLabel: q.negative.label,
      negativeNext: q.negative.next === endId ? END_NODE_ID : q.negative.next,
    };
  });

  const flowchartEdgeColors = normalizeFlowchartEdgeColors(def.settings.flowchart?.edgeColors);
  const flowchartOrientation = def.settings.flowchart?.orientation;
  const flowchartArrowStyle = def.settings.flowchart?.arrowStyle;
  const flowchartEdgePattern = def.settings.flowchart?.edgePattern;
  const flowchartAnimateEdges = def.settings.flowchart?.animateEdges;
  const flowchartHighlightWidth = def.settings.flowchart?.edgeHighlightWidth;
  const flowchartPositions = normalizeFlowchartPositions(def.settings.flowchart?.positions);

  return {
    slug: def.slug,
    title: def.title,
    description: def.description ?? '',
    locale: def.locale,
    durationMode: def.estimatedMinutes ? 'manual' : 'auto',
    manualMinutes: def.estimatedMinutes ?? estimateInterviewMinutes(def),
    collectRespondentName: Boolean(def.settings.collectRespondentName),
    collectRespondentAge: Boolean(def.settings.collectRespondentAge),
    openingEnabled: Boolean(def.settings.opening?.enabled),
    openingTitle: def.settings.opening?.title ?? '',
    openingMessage: def.settings.opening?.message ?? '',
    openingAudioUrl: def.settings.opening?.promptAudioUrl ?? '',
    openingAudioSrt: def.settings.opening?.promptAudioSrt,
    openingAudioCacheKey: def.settings.opening?.promptAudioCacheKey,
    consentVersion: def.settings.consent.version,
    consentTitle: def.settings.consent.title,
    consentBody: def.settings.consent.body,
    defaultMaxAnswerSeconds: def.settings.maxAnswerSeconds,
    retentionDays: def.settings.retentionDays,
    perAnswerConfirm: def.settings.review.perAnswerConfirm,
    finalReview: def.settings.review.finalReview,
    skepticismMode: resolveSkepticismMode(def),
    openInputMode: resolveOpenInputMode(def),
    selfieMode: def.settings.selfie?.mode ?? 'disabled',
    selfieAspectRatio: def.settings.selfie?.aspectRatio ?? '1:1',
    selfieCustomWidth: def.settings.selfie?.customAspectWidth ?? 3,
    selfieCustomHeight: def.settings.selfie?.customAspectHeight ?? 4,
    ...(flowchartEdgeColors ? { flowchartEdgeColors } : {}),
    ...(flowchartOrientation ? { flowchartOrientation } : {}),
    ...(flowchartArrowStyle ? { flowchartArrowStyle } : {}),
    ...(flowchartEdgePattern ? { flowchartEdgePattern } : {}),
    ...(flowchartAnimateEdges !== undefined ? { flowchartAnimateEdges } : {}),
    ...(flowchartHighlightWidth !== undefined ? { flowchartHighlightWidth } : {}),
    ...(flowchartPositions ? { flowchartPositions } : {}),
    startId: def.start,
    endId,
    endTitle: endNode && endNode.type === 'end' ? endNode.title : 'Terima kasih!',
    endMessage:
      endNode && endNode.type === 'end'
        ? endNode.message
        : 'Semua jawaban Anda sudah tersimpan dengan aman.',
    endAudioUrl: endNode && endNode.type === 'end' ? (endNode.promptAudioUrl ?? '') : '',
    endAudioSrt: endNode && endNode.type === 'end' ? endNode.promptAudioSrt : undefined,
    endAudioCacheKey: endNode && endNode.type === 'end' ? endNode.promptAudioCacheKey : undefined,
    endActionLabel: endNode && endNode.type === 'end' ? (endNode.actionLabel ?? '') : '',
    endActionUrl: endNode && endNode.type === 'end' ? (endNode.actionUrl ?? '') : '',
    questions: mapped,
  };
}

export function resolveDraftStartId(
  draft: Pick<InterviewBuilderDraft, 'startId' | 'questions'>,
): string {
  if (draft.startId === '') return '';
  const questionIds = new Set(draft.questions.map((q) => q.id));
  return draft.startId && questionIds.has(draft.startId)
    ? draft.startId
    : (draft.questions[0]?.id ?? 'p1');
}

export function builderDraftToDefinition(draft: InterviewBuilderDraft): InterviewDefinition {
  const slug = slugifyTitle(draft.slug.trim() || draft.title);
  const startId = resolveDraftStartId(draft);
  const resolvedEndId =
    draft.endId && /^[a-z][a-z0-9_]*$/.test(draft.endId) ? draft.endId : END_NODE_ID;

  const mapTarget = (target: string) => {
    if (target === END_NODE_ID) return resolvedEndId;
    return target;
  };

  const questions: Question[] = draft.questions.map((q) => {
    const audioTrimmed = q.promptAudioUrl.trim();
    const srtTrimmed = q.promptAudioSrt?.trim() ?? '';
    const cacheKeyTrimmed = q.promptAudioCacheKey?.trim() ?? '';
    const nodeColorTrimmed = q.nodeColor?.trim();
    const nodeShape = q.nodeShape;
    if (q.type === 'open') {
      return {
        id: q.id,
        type: 'open',
        prompt: q.prompt.trim(),
        ...(q.helper.trim() ? { helper: q.helper.trim() } : {}),
        ...(audioTrimmed ? { promptAudioUrl: audioTrimmed } : {}),
        ...(audioTrimmed && srtTrimmed ? { promptAudioSrt: srtTrimmed } : {}),
        ...(audioTrimmed && cacheKeyTrimmed ? { promptAudioCacheKey: cacheKeyTrimmed } : {}),
        ...(audioTrimmed && srtTrimmed ? extractSrtProvenance(q) : {}),
        ...(q.disabled ? { disabled: true } : {}),
        ...(nodeColorTrimmed ? { nodeColor: nodeColorTrimmed } : {}),
        ...(nodeShape ? { nodeShape } : {}),
        ...(q.optional ? { optional: true } : {}),
        ...(q.skepticismEnabled ? { skepticismEnabled: true } : {}),
        ...(q.maxAnswerSeconds !== draft.defaultMaxAnswerSeconds
          ? { maxAnswerSeconds: q.maxAnswerSeconds }
          : {}),
        next: mapTarget(q.next),
      };
    }

    return {
      id: q.id,
      type: 'binary',
      prompt: q.prompt.trim(),
      ...(q.helper.trim() ? { helper: q.helper.trim() } : {}),
      ...(audioTrimmed ? { promptAudioUrl: audioTrimmed } : {}),
      ...(audioTrimmed && srtTrimmed ? { promptAudioSrt: srtTrimmed } : {}),
      ...(audioTrimmed && cacheKeyTrimmed ? { promptAudioCacheKey: cacheKeyTrimmed } : {}),
      ...(audioTrimmed && srtTrimmed ? extractSrtProvenance(q) : {}),
      ...(q.disabled ? { disabled: true } : {}),
      ...(nodeColorTrimmed ? { nodeColor: nodeColorTrimmed } : {}),
      ...(nodeShape ? { nodeShape } : {}),
      positive: {
        label: q.positiveLabel.trim() || 'Ya',
        next: mapTarget(q.positiveNext),
      },
      negative: {
        label: q.negativeLabel.trim() || 'Tidak',
        next: mapTarget(q.negativeNext),
      },
    };
  });

  const endAudioTrimmed = draft.endAudioUrl.trim();
  const endSrtTrimmed = draft.endAudioSrt?.trim() ?? '';
  const endCacheKeyTrimmed = draft.endAudioCacheKey?.trim() ?? '';
  const endActionLabelTrimmed = draft.endActionLabel.trim();
  const endActionUrlTrimmed = draft.endActionUrl.trim();

  questions.push({
    id: resolvedEndId,
    type: 'end',
    title: draft.endTitle.trim() || 'Terima kasih!',
    message: draft.endMessage.trim() || 'Semua jawaban Anda sudah tersimpan dengan aman.',
    ...(endAudioTrimmed ? { promptAudioUrl: endAudioTrimmed } : {}),
    ...(endAudioTrimmed && endSrtTrimmed ? { promptAudioSrt: endSrtTrimmed } : {}),
    ...(endAudioTrimmed && endCacheKeyTrimmed ? { promptAudioCacheKey: endCacheKeyTrimmed } : {}),
    ...(endActionLabelTrimmed ? { actionLabel: endActionLabelTrimmed } : {}),
    ...(endActionUrlTrimmed ? { actionUrl: endActionUrlTrimmed } : {}),
  });

  const normalizedEdgeColors = normalizeFlowchartEdgeColors(draft.flowchartEdgeColors);
  const normalizedPositions = normalizeFlowchartPositions(draft.flowchartPositions);
  const flowchartSettings = {
    ...(normalizedEdgeColors ? { edgeColors: normalizedEdgeColors } : {}),
    ...(draft.flowchartOrientation ? { orientation: draft.flowchartOrientation } : {}),
    ...(draft.flowchartArrowStyle ? { arrowStyle: draft.flowchartArrowStyle } : {}),
    ...(draft.flowchartEdgePattern ? { edgePattern: draft.flowchartEdgePattern } : {}),
    ...(draft.flowchartAnimateEdges !== undefined
      ? { animateEdges: draft.flowchartAnimateEdges }
      : {}),
    ...(draft.flowchartHighlightWidth !== undefined
      ? { edgeHighlightWidth: draft.flowchartHighlightWidth }
      : {}),
    ...(normalizedPositions ? { positions: normalizedPositions } : {}),
  };
  const hasFlowchartSettings = Object.keys(flowchartSettings).length > 0;

  const openingTitleTrimmed = draft.openingTitle.trim();
  const openingMessageTrimmed = draft.openingMessage.trim();
  const openingAudioTrimmed = draft.openingAudioUrl.trim();
  const openingSrtTrimmed = draft.openingAudioSrt?.trim() ?? '';
  const openingCacheKeyTrimmed = draft.openingAudioCacheKey?.trim() ?? '';
  const hasOpeningData =
    draft.openingEnabled ||
    Boolean(openingTitleTrimmed || openingMessageTrimmed || openingAudioTrimmed);

  return {
    schemaVersion: 1,
    slug,
    title: draft.title.trim(),
    ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
    locale: draft.locale,
    ...(draft.durationMode === 'manual' ? { estimatedMinutes: draft.manualMinutes } : {}),
    settings: {
      review: {
        perAnswerConfirm: draft.perAnswerConfirm,
        finalReview: draft.finalReview,
        skepticismMode: draft.skepticismMode,
        ...(draft.openInputMode !== 'voice_only' ? { openInputMode: draft.openInputMode } : {}),
      },
      ...(draft.collectRespondentName ? { collectRespondentName: true } : {}),
      ...(draft.collectRespondentAge ? { collectRespondentAge: true } : {}),
      ...(hasOpeningData
        ? {
            opening: {
              enabled: draft.openingEnabled,
              ...(openingTitleTrimmed ? { title: openingTitleTrimmed } : {}),
              ...(openingMessageTrimmed ? { message: openingMessageTrimmed } : {}),
              ...(openingAudioTrimmed ? { promptAudioUrl: openingAudioTrimmed } : {}),
              ...(openingAudioTrimmed && openingSrtTrimmed
                ? { promptAudioSrt: openingSrtTrimmed }
                : {}),
              ...(openingAudioTrimmed && openingCacheKeyTrimmed
                ? { promptAudioCacheKey: openingCacheKeyTrimmed }
                : {}),
            },
          }
        : {}),
      ...(draft.selfieMode !== 'disabled'
        ? {
            selfie: {
              mode: draft.selfieMode,
              aspectRatio: draft.selfieAspectRatio,
              ...(draft.selfieAspectRatio === 'custom'
                ? {
                    customAspectWidth: Math.max(
                      1,
                      Math.min(100, Math.round(draft.selfieCustomWidth || 1)),
                    ),
                    customAspectHeight: Math.max(
                      1,
                      Math.min(100, Math.round(draft.selfieCustomHeight || 1)),
                    ),
                  }
                : {}),
            },
          }
        : {}),
      ...(hasFlowchartSettings ? { flowchart: flowchartSettings } : {}),
      maxAnswerSeconds: draft.defaultMaxAnswerSeconds,
      retentionDays: draft.retentionDays,
      consent: {
        version: draft.consentVersion.trim() || DEFAULT_CONSENT_VERSION,
        title: draft.consentTitle.trim(),
        body: draft.consentBody.trim(),
      },
    },
    start: startId,
    questions,
  };
}

export { previewEstimatedMinutes, validateBuilderDraftHuman };
