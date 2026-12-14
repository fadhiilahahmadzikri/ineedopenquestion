import {
  formatQuestionTargetLabel,
  resolveDraftStartId,
  type InterviewBuilderDraft,
} from './builder';
import {
  collectAdvancedDetails,
  collectFlowchartDetails,
  collectGeneralDetails,
} from './builder-unsaved-diff-collectors';
import { collectQuestionFieldDetails, truncateDiffText } from './builder-unsaved-diff-question';
import type { SelectableWebhookDestination } from '../ui/InterviewDestinationsSection';
import type { BuilderSectionTab } from '../ui/InterviewStepperTabs';

export type QuestionModalFieldKey =
  | 'prompt'
  | 'promptAudioUrl'
  | 'promptMediaUrl'
  | 'next'
  | 'positiveLabel'
  | 'positiveNext'
  | 'negativeLabel'
  | 'negativeNext'
  | 'disabled'
  | 'helper'
  | 'optional'
  | 'skepticismEnabled'
  | 'maxAnswerSeconds';

export type BuilderDiffJumpTarget =
  | { kind: 'anchor'; tab: BuilderSectionTab; anchorId: string }
  | { kind: 'question_modal'; questionId: string; fieldKey: QuestionModalFieldKey }
  | { kind: 'questions_tab' }
  | { kind: 'flowchart_studio' };

export interface BuilderUnsavedChangeDetail {
  id: string;
  fieldLabel: string;
  changeSummary: string;
  target: BuilderDiffJumpTarget;
}

export interface BuilderUnsavedRecordGroup {
  id: string;
  title: string;
  subtitle?: string;
  changeCount: number;
  items: BuilderUnsavedChangeDetail[];
}

export interface BuilderUnsavedChangesReport {
  totalCount: number;
  groups: BuilderUnsavedRecordGroup[];
}

/**
 * Single authoritative diff model between the saved baseline and active draft.
 * Produces human-friendly Indonesian record groups, drill-down jump targets, and
 * an exact consolidated totalCount shared with header badges and discard controls.
 */
export function buildBuilderUnsavedChangesReport(params: {
  baselineDraft: InterviewBuilderDraft;
  currentDraft: InterviewBuilderDraft;
  baselineDestIds: readonly string[];
  currentDestIds: readonly string[];
  availableDestinations?: readonly SelectableWebhookDestination[];
}): BuilderUnsavedChangesReport {
  const {
    baselineDraft,
    currentDraft,
    baselineDestIds,
    currentDestIds,
    availableDestinations = [],
  } = params;

  const groups: BuilderUnsavedRecordGroup[] = [];
  const pushGroup = (
    id: string,
    title: string,
    items: BuilderUnsavedChangeDetail[],
    subtitle?: string,
  ) => {
    if (items.length === 0) return;
    groups.push({ id, title, subtitle, changeCount: items.length, items });
  };

  pushGroup('section:general', 'Informasi Umum', collectGeneralDetails(baselineDraft, currentDraft));

  const baseStart = resolveDraftStartId(baselineDraft);
  const currStart = resolveDraftStartId(currentDraft);
  if (baseStart !== currStart) {
    pushGroup('section:start', 'Titik Mulai Alur', [
      {
        id: 'flow:startId',
        fieldLabel: 'Pertanyaan pertama',
        changeSummary: currStart
          ? `Dimulai dari "${formatQuestionTargetLabel(currentDraft.questions, currStart)}"`
          : 'Titik mulai dilepas',
        target: currStart
          ? { kind: 'anchor', tab: 'questions', anchorId: `builder-question-${currStart}` }
          : { kind: 'questions_tab' },
      },
    ]);
  }

  const baselineById = new Map(baselineDraft.questions.map((q, idx) => [q.id, { q, idx }] as const));
  const currentIds = new Set(currentDraft.questions.map((q) => q.id));

  for (let i = 0; i < currentDraft.questions.length; i += 1) {
    const q = currentDraft.questions[i]!;
    const prev = baselineById.get(q.id);
    const subtitle = q.prompt.trim() || prev?.q.prompt.trim() || undefined;

    if (!prev) {
      pushGroup(
        `question:${q.id}`,
        `Pertanyaan #${i + 1}`,
        [
          {
            id: `q:${q.id}:added`,
            fieldLabel: 'Pertanyaan baru',
            changeSummary:
              q.type === 'binary'
                ? 'Pertanyaan pilihan ditambahkan ke daftar'
                : 'Pertanyaan jawaban suara ditambahkan ke daftar',
            target: { kind: 'question_modal', questionId: q.id, fieldKey: 'prompt' },
          },
        ],
        subtitle,
      );
      continue;
    }

    const details = collectQuestionFieldDetails(prev.q, q, currentDraft.questions);
    if (details.length === 0 && prev.idx !== i) {
      details.push({
        id: `q:${q.id}:order`,
        fieldLabel: 'Urutan pertanyaan',
        changeSummary: `Dipindahkan dari #${prev.idx + 1} ke urutan #${i + 1}`,
        target: { kind: 'anchor', tab: 'questions', anchorId: `builder-question-${q.id}` },
      });
    }
    pushGroup(`question:${q.id}`, `Pertanyaan #${i + 1}`, details, subtitle);
  }

  const removedItems: BuilderUnsavedChangeDetail[] = [];
  baselineDraft.questions.forEach((prevQ, prevIdx) => {
    if (!currentIds.has(prevQ.id)) {
      removedItems.push({
        id: `q:${prevQ.id}:removed`,
        fieldLabel: `Eks Pertanyaan #${prevIdx + 1}`,
        changeSummary: `Dihapus (${truncateDiffText(prevQ.prompt)})`,
        target: { kind: 'questions_tab' },
      });
    }
  });
  pushGroup('section:removed_questions', 'Pertanyaan Dihapus', removedItems);

  pushGroup(
    'section:advanced',
    'Pengaturan Lanjutan',
    collectAdvancedDetails(baselineDraft, currentDraft),
  );

  const destNameById = new Map(availableDestinations.map((d) => [d.id, d.name] as const));
  const baseDests = new Set(baselineDestIds);
  const currDests = new Set(currentDestIds);
  const destItems: BuilderUnsavedChangeDetail[] = [];

  for (const id of currDests) {
    if (!baseDests.has(id)) {
      const name = destNameById.get(id) ?? 'Saluran cadangan';
      destItems.push({
        id: `dest:add:${id}`,
        fieldLabel: name,
        changeSummary: 'Saluran backup dihubungkan',
        target: { kind: 'anchor', tab: 'destinations', anchorId: `builder-dest-${id}` },
      });
    }
  }
  for (const id of baseDests) {
    if (!currDests.has(id)) {
      const name = destNameById.get(id) ?? 'Saluran cadangan';
      destItems.push({
        id: `dest:remove:${id}`,
        fieldLabel: name,
        changeSummary: 'Saluran backup dilepas',
        target: { kind: 'anchor', tab: 'destinations', anchorId: `builder-dest-${id}` },
      });
    }
  }
  pushGroup('section:destinations', 'Backup Wawancara', destItems);

  pushGroup(
    'section:flowchart',
    'Tampilan Mode Flowchart',
    collectFlowchartDetails(baselineDraft, currentDraft),
  );

  const totalCount = groups.reduce((acc, g) => acc + g.changeCount, 0);
  return { totalCount, groups };
}
