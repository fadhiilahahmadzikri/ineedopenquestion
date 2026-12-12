import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { collectSessionEditedQuestionIds } from './builder-mutations';
import {
  buildFlowchartUnsavedChangesReport,
  computeBranchPathIsolation,
  computeFlowchartSnapshotDiff,
  countFlowchartUnsavedChanges,
  type FlowchartWorkspaceSnapshot,
} from './flowchart-diff';

function buildBranchingDraft() {
  const draft = createEmptyBuilderDraft();
  draft.startId = 'q1';
  draft.questions = [
    {
      id: 'q1',
      type: 'binary',
      prompt: 'Apakah pernah dirawat inap?',
      helper: '',
      promptAudioUrl: '',
      positiveLabel: 'Ya',
      positiveNext: 'q_yes',
      negativeLabel: 'Tidak',
      negativeNext: 'q_no',
    },
    {
      id: 'q_yes',
      type: 'open',
      prompt: 'Ceritakan pengalaman rawat inap Anda.',
      helper: '',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 90,
      next: 'q_final',
    },
    {
      id: 'q_no',
      type: 'open',
      prompt: 'Bagaimana pengalaman rawat jalan Anda?',
      helper: '',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 90,
      next: 'q_final',
    },
    {
      id: 'q_final',
      type: 'open',
      prompt: 'Saran perbaikan layanan?',
      helper: '',
      promptAudioUrl: '',
      optional: true,
      maxAnswerSeconds: 60,
      next: END_NODE_ID,
    },
  ];
  return draft;
}

describe('flowchart-diff', () => {
  it('detects moved nodes, modified prompts, retargeted branch arrows, and orientation changes', () => {
    const baseDraft = buildBranchingDraft();
    const currentDraft = {
      ...baseDraft,
      questions: baseDraft.questions.map((q) => {
        if (q.id === 'q1') {
          return { ...q, positiveNext: 'q_final' };
        }
        if (q.id === 'q_no') {
          return { ...q, prompt: 'Diubah: rawat jalan' };
        }
        return q;
      }),
    };

    const previewSnapshot: FlowchartWorkspaceSnapshot = {
      draft: baseDraft,
      positions: { q1: { x: 100, y: 200 }, q_yes: { x: 400, y: 120 } },
      orientation: 'horizontal',
      arrowStyle: 'orthogonal',
      edgePattern: 'dashed',
      animateEdges: true,
      highlightWidth: 2,
    };
    const currentSnapshot: FlowchartWorkspaceSnapshot = {
      draft: currentDraft,
      positions: { q1: { x: 260, y: 200 }, q_yes: { x: 400, y: 120 } },
      orientation: 'vertical',
      arrowStyle: 'curved',
      edgePattern: 'solid',
      animateEdges: false,
      highlightWidth: 2,
    };

    const diff = computeFlowchartSnapshotDiff(previewSnapshot, currentSnapshot);

    expect(diff.movedNodeIds.has('q1')).toBe(true);
    expect(diff.movedNodeIds.has('q_yes')).toBe(false);
    expect(diff.modifiedQuestionIds.has('q_no')).toBe(true);
    expect(diff.modifiedEdgeIds.has('edge:q1:positiveNext')).toBe(true);
    expect(diff.modifiedEdgeIds.has('edge:q1:negativeNext')).toBe(false);
    expect(diff.highlightedNodeIds.has('q1')).toBe(true);
    expect(diff.highlightedNodeIds.has('q_no')).toBe(true);
    expect(diff.orientationChanged).toBe(true);
    expect(diff.arrowStyleChanged).toBe(true);
    expect(diff.changeSummary.join(' ')).toContain('Orientasi: Horizontal');
    expect(diff.changeSummary.join(' ')).toContain('Gaya panah: orthogonal');
    expect(diff.changeSummary.join(' ')).toContain('Pola garis: Putus-putus');
    expect(diff.changeSummary.join(' ')).toContain('Cabang #1 (Ya) diubah');
  });

  it('isolates full path from Mulai through selected branch only while excluding sibling branch', () => {
    const draft = buildBranchingDraft();
    const isolation = computeBranchPathIsolation(draft, {
      source: 'q1',
      sourceHandle: 'positiveNext',
      target: 'q_yes',
    });

    expect(isolation.activeNodeIds.has('__start__')).toBe(true);
    expect(isolation.activeNodeIds.has('q1')).toBe(true);
    expect(isolation.activeNodeIds.has('q_yes')).toBe(true);
    expect(isolation.activeNodeIds.has('q_final')).toBe(true);
    expect(isolation.activeNodeIds.has(END_NODE_ID)).toBe(true);
    expect(isolation.activeNodeIds.has('q_no')).toBe(false);

    expect(isolation.activeEdgeIds.has('edge:__start__:start')).toBe(true);
    expect(isolation.activeEdgeIds.has('edge:q1:positiveNext')).toBe(true);
    expect(isolation.activeEdgeIds.has('edge:q_yes:next')).toBe(true);
    expect(isolation.activeEdgeIds.has('edge:q1:negativeNext')).toBe(false);
    expect(isolation.activeEdgeIds.has('edge:q_no:next')).toBe(false);
  });

  it('counts agnostic unsaved changes across structural, SRT, color, and position edits with zero false positives', () => {
    const baseDraft = buildBranchingDraft();
    const baseSnap: FlowchartWorkspaceSnapshot = {
      draft: baseDraft,
      positions: { q1: { x: 0, y: 0 }, q_yes: { x: 200, y: 0 } },
      orientation: 'horizontal',
      arrowStyle: 'orthogonal',
      edgePattern: 'solid',
      animateEdges: false,
      highlightWidth: 2,
    };

    expect(countFlowchartUnsavedChanges(baseSnap, baseSnap)).toBe(0);

    const editedDraft = {
      ...baseDraft,
      title: 'Survei Revisi',
      questions: baseDraft.questions.map((q) =>
        q.id === 'q1' ? { ...q, promptAudioSrt: '1\n00:00:00,000 --> 00:00:01,000\nHalo' } : q,
      ),
    };
    const editedSnap: FlowchartWorkspaceSnapshot = {
      ...baseSnap,
      draft: editedDraft,
      arrowStyle: 'curved',
      positions: { q1: { x: 40, y: 0 }, q_yes: { x: 200, y: 0 } },
    };

    // 1 metadata change (title) + 1 content change (q1 SRT) + 1 arrowStyle + 1 moved node (q1)
    expect(countFlowchartUnsavedChanges(baseSnap, editedSnap)).toBe(4);

    const report = buildFlowchartUnsavedChangesReport(baseSnap, editedSnap);
    expect(report.totalCount).toBe(4);
    expect(report.groups.map((g) => g.id)).toEqual([
      'section:general',
      'question:q1',
      'section:flowchart',
    ]);
    const canvasGroup = report.groups.find((g) => g.id === 'section:flowchart');
    expect(canvasGroup?.items.map((item) => item.fieldLabel)).toEqual([
      'Gaya panah alur',
      'Posisi Pertanyaan #1',
    ]);
  });

  it('merges edge color overrides cleanly with canvas layout diffs without duplicate group keys', () => {
    const baseDraft = buildBranchingDraft();
    const baseSnap: FlowchartWorkspaceSnapshot = {
      draft: baseDraft,
      positions: { q1: { x: 0, y: 0 } },
      orientation: 'horizontal',
      arrowStyle: 'orthogonal',
      edgePattern: 'dashed',
      animateEdges: true,
      highlightWidth: 2,
    };
    const currSnap: FlowchartWorkspaceSnapshot = {
      ...baseSnap,
      orientation: 'vertical',
      draft: {
        ...baseDraft,
        flowchartEdgeColors: { start: '#22c55e' },
      },
    };

    const report = buildFlowchartUnsavedChangesReport(baseSnap, currSnap);
    const flowchartGroups = report.groups.filter((g) => g.id === 'section:flowchart');
    expect(flowchartGroups).toHaveLength(1);
    expect(flowchartGroups[0]?.changeCount).toBe(2);
  });

  it('tracks session-edited question IDs stably across neighbor reordering without marking untouched rows', () => {
    const baseDraft = buildBranchingDraft();
    const insertedQuestion = {
      id: 'q_inserted',
      type: 'open' as const,
      prompt: 'Pertanyaan sisipan baru',
      helper: '',
      promptAudioUrl: '',
      optional: false,
      maxAnswerSeconds: 45,
      next: 'q_yes',
    };

    // Insert at index 1 (before q_yes, q_no, q_final) and modify only q_no
    const currentQuestions = [
      baseDraft.questions[0]!,
      insertedQuestion,
      baseDraft.questions[1]!,
      { ...baseDraft.questions[2]!, prompt: 'Diubah: pengalaman rawat jalan' },
      baseDraft.questions[3]!,
    ];

    const editedIds = collectSessionEditedQuestionIds({
      baselineQuestions: baseDraft.questions,
      currentQuestions,
      baselinePositions: {
        q1: { x: 0, y: 0 },
        q_yes: { x: 200, y: 0 },
        q_no: { x: 200, y: 120 },
        q_final: { x: 400, y: 60 },
      },
      currentPositions: {
        q1: { x: 0, y: 0 },
        q_inserted: { x: 120, y: 0 },
        // Shifted < 2px jitter should not mark q_yes as edited
        q_yes: { x: 201, y: 0 },
        q_no: { x: 200, y: 120 },
        // Explicitly dragged q_final (> 2px) should mark q_final
        q_final: { x: 460, y: 80 },
      },
    });

    expect(editedIds.has('q1')).toBe(false);
    expect(editedIds.has('q_yes')).toBe(false);
    expect(editedIds.has('q_inserted')).toBe(true);
    expect(editedIds.has('q_no')).toBe(true);
    expect(editedIds.has('q_final')).toBe(true);
  });
});
