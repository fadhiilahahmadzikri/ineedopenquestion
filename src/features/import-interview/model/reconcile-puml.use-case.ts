import {
  validateInterview,
  type InterviewDefinition,
  type ValidationIssue,
} from '@/entities/interview';
import type { Result } from '@/shared/lib/result';
import {
  builderDraftToDefinition,
  createEmptyBuilderDraft,
  resolveDraftStartId,
  slugifyTitle,
  withQuestionActiveState,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import { preservePostMediaAudioAssets, resolveQuestionPromptMediaField } from './builder-media';
import { extractSrtProvenance } from './builder-srt-provenance';
import {
  PUML_MILESTONE_TITLES,
  type ParsedPumlInterview,
  type PumlConstraintError,
  type PumlDiffItem,
  type PumlDiffSummary,
  type PumlMilestoneKey,
  type PumlMilestoneResult,
  type PumlParsedQuestion,
} from './puml-contract';
import { parsePumlStrict } from './puml-parser';

export interface ReconcilePumlInput {
  rawText: string;
  currentDraft?: InterviewBuilderDraft;
}

export interface PumlReconciliationPlan {
  isReady: boolean;
  milestones: PumlMilestoneResult[];
  errors: string[];
  warnings: string[];
  diff?: PumlDiffSummary;
  nextDraft?: InterviewBuilderDraft;
  nextDefinition?: InterviewDefinition;
  rawText: string;
}

export type PumlInterviewValidatorPort = (
  rawJson: unknown,
) => Result<{ definition: InterviewDefinition; warnings: ValidationIssue[] }, ValidationIssue[]>;

function formatPromptSnippet(text: string, limit = 56): string {
  const clean = text.trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit - 1)}…`;
}

function mergeParsedQuestion(
  parsedQ: PumlParsedQuestion,
  existing: BuilderQuestion | undefined,
  defaultMaxAnswerSeconds: number,
): BuilderQuestion {
  const mergedMedia = preservePostMediaAudioAssets(parsedQ.promptMedia, existing?.promptMedia);
  const preservedAssets = {
    promptAudioUrl: existing?.promptAudioUrl ?? '',
    ...(existing?.promptAudioSrt ? { promptAudioSrt: existing.promptAudioSrt } : {}),
    ...(existing?.promptAudioCacheKey
      ? { promptAudioCacheKey: existing.promptAudioCacheKey }
      : {}),
    ...(existing?.promptAudioSrt ? extractSrtProvenance(existing) : {}),
    ...(existing?.nodeColor ? { nodeColor: existing.nodeColor } : {}),
    ...resolveQuestionPromptMediaField(mergedMedia),
  };

  const base =
    parsedQ.type === 'open'
      ? {
          id: parsedQ.id,
          type: 'open' as const,
          prompt: parsedQ.prompt,
          helper: parsedQ.helper,
          ...preservedAssets,
          optional: parsedQ.optional,
          maxAnswerSeconds: parsedQ.maxAnswerSeconds ?? defaultMaxAnswerSeconds,
          next: parsedQ.next,
        }
      : {
          id: parsedQ.id,
          type: 'binary' as const,
          prompt: parsedQ.prompt,
          helper: parsedQ.helper,
          ...preservedAssets,
          positiveLabel: parsedQ.positiveLabel,
          positiveNext: parsedQ.positiveNext,
          negativeLabel: parsedQ.negativeLabel,
          negativeNext: parsedQ.negativeNext,
        };

  return withQuestionActiveState(base, !parsedQ.disabled);
}

function detectChangedFields(
  prev: BuilderQuestion,
  next: BuilderQuestion,
): string[] {
  const changed: string[] = [];
  if (prev.type !== next.type) changed.push('Tipe');
  if (prev.prompt !== next.prompt) changed.push('Teks pertanyaan');
  if (prev.helper !== next.helper) changed.push('Helper');
  if (JSON.stringify(prev.promptMedia ?? null) !== JSON.stringify(next.promptMedia ?? null)) {
    changed.push('Media pendamping');
  }
  if (Boolean(prev.disabled) !== Boolean(next.disabled)) changed.push('Status aktif');

  if (prev.type === 'open' && next.type === 'open') {
    if (prev.optional !== next.optional) changed.push('Opsional');
    if (prev.maxAnswerSeconds !== next.maxAnswerSeconds) changed.push('Batas rekam');
    if (prev.next !== next.next) changed.push('Jalur lanjut');
  } else if (prev.type === 'binary' && next.type === 'binary') {
    if (prev.positiveLabel !== next.positiveLabel || prev.negativeLabel !== next.negativeLabel) {
      changed.push('Label cabang');
    }
    if (prev.positiveNext !== next.positiveNext || prev.negativeNext !== next.negativeNext) {
      changed.push('Tujuan cabang');
    }
  } else if (prev.type !== next.type) {
    changed.push('Struktur cabang');
  }

  return changed;
}

function buildGranularDiff(
  baseline: InterviewBuilderDraft,
  nextDraft: InterviewBuilderDraft,
  isBaselineSynthetic: boolean,
): PumlDiffSummary {
  const items: PumlDiffItem[] = [];
  const prevById = new Map(
    baseline.questions.map((q, idx) => [q.id, { q, idx }] as const),
  );
  const nextIds = new Set(nextDraft.questions.map((q) => q.id));

  let addedCount = 0;
  let modifiedCount = 0;
  let reorderedCount = 0;
  let unchangedCount = 0;
  let preservedAudioCount = 0;

  if (!isBaselineSynthetic) {
    nextDraft.questions.forEach((nextQ, nextIdx) => {
      const prevEntry = prevById.get(nextQ.id);
      if (prevEntry && (nextQ.promptAudioUrl.trim() || nextQ.promptAudioSrt?.trim())) {
        preservedAudioCount += 1;
      }

      if (!prevEntry) {
        addedCount += 1;
        items.push({
          id: nextQ.id,
          kind: 'added',
          orderNumber: nextIdx + 1,
          promptPreview: formatPromptSnippet(nextQ.prompt),
          changedFields: ['Pertanyaan baru'],
        });
        return;
      }

      const fields = detectChangedFields(prevEntry.q, nextQ);
      const orderChanged = prevEntry.idx !== nextIdx;

      if (fields.length > 0) {
        modifiedCount += 1;
        items.push({
          id: nextQ.id,
          kind: 'modified',
          orderNumber: nextIdx + 1,
          promptPreview: formatPromptSnippet(nextQ.prompt),
          changedFields: orderChanged
            ? [...fields, `Urutan #${prevEntry.idx + 1} -> #${nextIdx + 1}`]
            : fields,
        });
        return;
      }

      if (orderChanged) {
        reorderedCount += 1;
        items.push({
          id: nextQ.id,
          kind: 'reordered',
          orderNumber: nextIdx + 1,
          promptPreview: formatPromptSnippet(nextQ.prompt),
          changedFields: [`Urutan #${prevEntry.idx + 1} -> #${nextIdx + 1}`],
        });
        return;
      }

      unchangedCount += 1;
    });
  } else {
    nextDraft.questions.forEach((nextQ, nextIdx) => {
      addedCount += 1;
      items.push({
        id: nextQ.id,
        kind: 'added',
        orderNumber: nextIdx + 1,
        promptPreview: formatPromptSnippet(nextQ.prompt),
        changedFields: ['Pertanyaan baru'],
      });
    });
  }

  const removedAudioIds: string[] = [];
  let removedCount = 0;
  if (!isBaselineSynthetic) {
    baseline.questions.forEach((prevQ, prevIdx) => {
      if (nextIds.has(prevQ.id)) return;
      removedCount += 1;
      const hasAudio = Boolean(prevQ.promptAudioUrl.trim() || prevQ.promptAudioSrt?.trim());
      if (hasAudio) removedAudioIds.push(prevQ.id);
      items.push({
        id: prevQ.id,
        kind: 'removed',
        orderNumber: prevIdx + 1,
        promptPreview: formatPromptSnippet(prevQ.prompt),
        changedFields: ['Dihapus dari PUML'],
        hasAudioAsset: hasAudio,
      });
    });
  }

  const titleChanged = isBaselineSynthetic
    ? Boolean(nextDraft.title.trim())
    : nextDraft.title.trim() !== baseline.title.trim();
  const startChanged = isBaselineSynthetic
    ? true
    : resolveDraftStartId(nextDraft) !== resolveDraftStartId(baseline);

  const hasAnyChange =
    isBaselineSynthetic ||
    titleChanged ||
    startChanged ||
    addedCount > 0 ||
    modifiedCount > 0 ||
    reorderedCount > 0 ||
    removedCount > 0;

  return {
    titleChanged,
    startChanged,
    addedCount,
    modifiedCount,
    reorderedCount,
    removedCount,
    unchangedCount,
    preservedAudioCount,
    removedAudioIds,
    items,
    hasAnyChange,
  };
}

function makeMilestone(
  key: PumlMilestoneKey,
  status: PumlMilestoneResult['status'],
  detail: string,
): PumlMilestoneResult {
  return {
    key,
    label: PUML_MILESTONE_TITLES[key],
    status,
    detail,
  };
}

function buildPendingMilestones(): PumlMilestoneResult[] {
  return [
    makeMilestone('envelope', 'pending', 'Menunggu kode @startuml ... @enduml.'),
    makeMilestone('nodes_and_attributes', 'pending', 'Menunggu deklarasi node pertanyaan.'),
    makeMilestone('edges_and_dag', 'pending', 'Menunggu validasi kabel dan graf DAG.'),
    makeMilestone('reconcile_diff', 'pending', 'Menunggu perbandingan draf.'),
  ];
}

function groupErrorsByGate(errors: readonly PumlConstraintError[]) {
  return {
    envelope: errors.filter((e) => e.gate === 'envelope').map((e) => e.message),
    nodes: errors.filter((e) => e.gate === 'nodes_and_attributes').map((e) => e.message),
    edges: errors.filter((e) => e.gate === 'edges_and_dag').map((e) => e.message),
  };
}

function applyParsedToCandidateDraft(
  parsed: ParsedPumlInterview,
  baseDraft: InterviewBuilderDraft,
  isBaselineSynthetic: boolean,
): InterviewBuilderDraft {
  const existingById = new Map(baseDraft.questions.map((q) => [q.id, q] as const));
  const resolvedTitle = parsed.title ?? (baseDraft.title.trim() || 'Wawancara Baru');

  return {
    ...baseDraft,
    title: resolvedTitle,
    ...(isBaselineSynthetic && !baseDraft.slug.trim()
      ? { slug: slugifyTitle(resolvedTitle) }
      : {}),
    startId: parsed.startId,
    questions: parsed.questions.map((q) =>
      mergeParsedQuestion(
        q,
        isBaselineSynthetic ? undefined : existingById.get(q.id),
        baseDraft.defaultMaxAnswerSeconds,
      ),
    ),
  };
}

/**
 * Use case orchestrating strict 4-milestone PUML validation and non-destructive reconciliation
 * against an active interview draft while keeping existing audio/SRT assets intact.
 */
export class ReconcilePumlToDraftUseCase {
  constructor(private readonly validator: PumlInterviewValidatorPort = validateInterview) {}

  execute(input: ReconcilePumlInput): PumlReconciliationPlan {
    const rawText = input.rawText;
    if (!rawText.trim()) {
      return {
        isReady: false,
        milestones: buildPendingMilestones(),
        errors: [],
        warnings: [],
        rawText,
      };
    }

    const parseRes = parsePumlStrict(rawText);
    if (!parseRes.ok) {
      const grouped = groupErrorsByGate(parseRes.error);
      const envelopeOk = grouped.envelope.length === 0;
      const nodesOk = envelopeOk && grouped.nodes.length === 0;
      const edgesOk = nodesOk && grouped.edges.length === 0;

      return {
        isReady: false,
        milestones: [
          makeMilestone(
            'envelope',
            envelopeOk ? 'passed' : 'failed',
            envelopeOk ? 'Bingkai @startuml valid.' : grouped.envelope[0]!,
          ),
          makeMilestone(
            'nodes_and_attributes',
            !envelopeOk ? 'pending' : nodesOk ? 'passed' : 'failed',
            !envelopeOk
              ? 'Perbaiki sintaks blok terlebih dahulu.'
              : nodesOk
                ? 'ID, tipe, dan batas karakter valid.'
                : grouped.nodes[0]!,
          ),
          makeMilestone(
            'edges_and_dag',
            !nodesOk ? 'pending' : edgesOk ? 'passed' : 'failed',
            !nodesOk
              ? 'Perbaiki deklarasi node terlebih dahulu.'
              : grouped.edges[0] ?? 'Menunggu verifikasi graf.',
          ),
          makeMilestone('reconcile_diff', 'pending', 'Menunggu seluruh validasi lolos.'),
        ],
        errors: parseRes.error.map((e) => e.message),
        warnings: [],
        rawText,
      };
    }

    const isBaselineSynthetic = !input.currentDraft;
    const baseDraft = input.currentDraft ?? createEmptyBuilderDraft();
    const candidateDraft = applyParsedToCandidateDraft(
      parseRes.value,
      baseDraft,
      isBaselineSynthetic,
    );
    const candidateDefinition = builderDraftToDefinition(candidateDraft);
    const validationRes = this.validator(candidateDefinition);

    if (!validationRes.ok) {
      const dagErrors = validationRes.error.map((issue) => `${issue.rule}: ${issue.message}`);
      return {
        isReady: false,
        milestones: [
          makeMilestone('envelope', 'passed', 'Bingkai @startuml valid.'),
          makeMilestone(
            'nodes_and_attributes',
            'passed',
            `${parseRes.value.questions.length} pertanyaan lolos batas & ID.`,
          ),
          makeMilestone(
            'edges_and_dag',
            'failed',
            dagErrors[0] ?? 'Graf alur melanggar aturan DAG.',
          ),
          makeMilestone('reconcile_diff', 'pending', 'Menunggu perbaikan graf alur.'),
        ],
        errors: dagErrors,
        warnings: [],
        rawText,
      };
    }

    const diff = buildGranularDiff(baseDraft, candidateDraft, isBaselineSynthetic);
    const diffSummaryParts: string[] = [];
    if (diff.addedCount > 0) diffSummaryParts.push(`+${diff.addedCount} ditambah`);
    if (diff.modifiedCount > 0) diffSummaryParts.push(`~${diff.modifiedCount} diubah`);
    if (diff.reorderedCount > 0) diffSummaryParts.push(`${diff.reorderedCount} bergeser`);
    if (diff.removedCount > 0) diffSummaryParts.push(`-${diff.removedCount} dihapus`);
    const diffDetail =
      diffSummaryParts.length > 0
        ? diffSummaryParts.join(', ')
        : diff.hasAnyChange
          ? 'Judul atau pertanyaan awal berubah.'
          : 'Tidak ada perubahan dibanding draf saat ini.';

    return {
      isReady: true,
      milestones: [
        makeMilestone('envelope', 'passed', 'Bingkai @startuml valid.'),
        makeMilestone(
          'nodes_and_attributes',
          'passed',
          `${parseRes.value.questions.length} pertanyaan lolos batas & ID.`,
        ),
        makeMilestone('edges_and_dag', 'passed', 'Graf DAG terhubung utuh menuju [*].'),
        makeMilestone('reconcile_diff', 'passed', diffDetail),
      ],
      errors: [],
      warnings: validationRes.value.warnings.map((w) => w.message),
      diff,
      nextDraft: candidateDraft,
      nextDefinition: validationRes.value.definition,
      rawText,
    };
  }
}

export const reconcilePumlToDraftUseCase = new ReconcilePumlToDraftUseCase();

export function reconcilePumlToDraft(input: ReconcilePumlInput): PumlReconciliationPlan {
  return reconcilePumlToDraftUseCase.execute(input);
}
