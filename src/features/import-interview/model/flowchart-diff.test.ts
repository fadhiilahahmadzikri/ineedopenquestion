import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import {
  computeBranchPathIsolation,
  computeFlowchartSnapshotDiff,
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
});
