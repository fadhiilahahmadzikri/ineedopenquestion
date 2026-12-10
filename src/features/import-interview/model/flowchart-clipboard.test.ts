import { describe, expect, it } from 'vitest';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import {
  cloneQuestionsFromClipboard,
  createFlowchartClipboard,
  nudgeFlowchartPositions,
} from './flowchart-clipboard';
import type { FlowchartWorkspaceSnapshot } from './flowchart-diff';

function createSampleSnapshot(): FlowchartWorkspaceSnapshot {
  const base = createEmptyBuilderDraft();
  const draft = {
    ...base,
    startId: 'p1',
    questions: [
      {
        id: 'p1',
        type: 'open' as const,
        prompt: 'Pertanyaan pertama',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'binary' as const,
        prompt: 'Pertanyaan cabang',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        positiveLabel: 'Ya',
        positiveNext: 'p3',
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
      },
      {
        id: 'p3',
        type: 'open' as const,
        prompt: 'Pertanyaan akhir',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ],
  };

  return {
    draft,
    positions: {
      p1: { x: 100, y: 100 },
      p2: { x: 400, y: 100 },
      p3: { x: 700, y: 200 },
    },
    orientation: 'horizontal',
    arrowStyle: 'orthogonal',
    edgePattern: 'dashed',
    animateEdges: true,
    highlightWidth: 2,
  };
}

describe('flowchart-clipboard', () => {
  it('copies selected nodes with internal links remapped and offset positions on paste', () => {
    const snapshot = createSampleSnapshot();
    const clipboard = createFlowchartClipboard(snapshot, ['p1', 'p2']);
    expect(clipboard).not.toBeNull();

    const pasted = cloneQuestionsFromClipboard(snapshot, clipboard!);
    expect(pasted).not.toBeNull();
    expect(pasted!.createdIds).toEqual(['p4', 'p5']);

    const clonedP4 = pasted!.snapshot.draft.questions.find((q) => q.id === 'p4');
    const clonedP5 = pasted!.snapshot.draft.questions.find((q) => q.id === 'p5');
    expect(clonedP4?.type === 'open' ? clonedP4.next : '').toBe('p5');
    expect(clonedP5?.type === 'binary' ? clonedP5.positiveNext : '').toBe('p3');
    expect(clonedP5?.type === 'binary' ? clonedP5.negativeNext : '').toBe(END_NODE_ID);

    expect(pasted!.snapshot.positions.p4).toEqual({
      x: 100 + FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX,
      y: 100 + FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX,
    });
    expect(pasted!.snapshot.positions.p5).toEqual({
      x: 400 + FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX,
      y: 100 + FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX,
    });
  });

  it('nudges selected node coordinates without mutating original snapshot', () => {
    const snapshot = createSampleSnapshot();
    const nudged = nudgeFlowchartPositions(snapshot, ['p1', 'p2'], 10, -10);

    expect(nudged.positions.p1).toEqual({ x: 110, y: 90 });
    expect(nudged.positions.p2).toEqual({ x: 410, y: 90 });
    expect(snapshot.positions.p1).toEqual({ x: 100, y: 100 });
  });
});
