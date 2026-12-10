import { describe, expect, it } from 'vitest';
import { END_NODE_ID, formatQuestionTargetLabel } from './builder';
import { doesRectOverlapAny } from './flowchart-layout-engine';
import {
  createBlankWorkspaceUseCase,
  detachFlowchartEdgeUseCase,
  removeFlowchartNodesBatchUseCase,
  removeFlowchartNodeUseCase,
  setFlowchartStartNodeUseCase,
  spawnOrphanNodeUseCase,
  swapFlowchartQuestionsUseCase,
  updateVisualNodeUseCase,
} from './flowchart-workspace-actions';

describe('flowchart-workspace use cases', () => {
  it('spawns a blank orphan node without any incoming or outgoing arrows in a non-overlapping spot', () => {
    const initial = createBlankWorkspaceUseCase.execute('Riset Layanan');
    const prevLast = initial.draft.questions[initial.draft.questions.length - 1]!;

    const { snapshot, createdId } = spawnOrphanNodeUseCase.execute(initial, { x: 400, y: 200 });
    expect(createdId).toBe('p3');
    const spawned = snapshot.draft.questions.find((q) => q.id === createdId)!;
    expect(spawned.prompt).toBe('');
    expect(spawned.type === 'open' ? spawned.next : '').toBe('');
    expect(formatQuestionTargetLabel(snapshot.draft.questions, '')).toBe('Belum terhubung');

    // Existing questions must NOT be auto-rewired toward newly spawned node
    const afterPrev = snapshot.draft.questions.find((q) => q.id === prevLast.id)!;
    expect(afterPrev.type === 'open' ? afterPrev.next : '').toBe(END_NODE_ID);
    expect(
      doesRectOverlapAny(createdId, snapshot.positions[createdId]!, snapshot.positions, 12),
    ).toBe(false);

    const edited = updateVisualNodeUseCase.execute(snapshot, createdId, {
      prompt: 'Pertanyaan dari drawer',
      mode: 'binary',
      needsAudio: false,
      positiveLabel: 'Sangat Puas',
      negativeLabel: 'Kurang',
    });
    const updatedNode = edited.draft.questions.find((q) => q.id === createdId)!;
    expect(updatedNode.prompt).toBe('Pertanyaan dari drawer');
    expect(updatedNode.type).toBe('binary');
    if (updatedNode.type === 'binary') {
      expect(updatedNode.positiveLabel).toBe('Sangat Puas');
      expect(updatedNode.positiveNext).toBe('');
      expect(updatedNode.negativeNext).toBe('');
    }
  });

  it('deletes middle node (5 -> 6 -> 7) WITHOUT bridging 5 -> 7 automatically', () => {
    const base = createBlankWorkspaceUseCase.execute('Uji Detach');
    base.draft.startId = 'q5';
    base.draft.questions = [
      {
        id: 'q5',
        type: 'open',
        prompt: 'Pertanyaan 5',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q6',
      },
      {
        id: 'q6',
        type: 'open',
        prompt: 'Pertanyaan 6',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q7',
      },
      {
        id: 'q7',
        type: 'open',
        prompt: 'Pertanyaan 7',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const res = removeFlowchartNodeUseCase.execute(base, 'q6');
    expect(res).not.toBeNull();
    const q5 = res!.snapshot.draft.questions.find((q) => q.id === 'q5')!;
    const q7 = res!.snapshot.draft.questions.find((q) => q.id === 'q7')!;
    expect(q5.type === 'open' ? q5.next : '').toBe('');
    expect(q7.type === 'open' ? q7.next : '').toBe(END_NODE_ID);
    expect(res!.snapshot.draft.questions.some((q) => q.id === 'q6')).toBe(false);
  });

  it('detaches single edge, clears Mulai connection, detaches all outgoing, and sets start node', () => {
    const base = createBlankWorkspaceUseCase.execute('Konteks Edge');
    const detachedEdge = detachFlowchartEdgeUseCase.executeSingle(base.draft, 'p1', 'next');
    expect(detachedEdge.questions[0]?.type === 'open' ? detachedEdge.questions[0].next : '').toBe(
      '',
    );

    const detachedStart = detachFlowchartEdgeUseCase.executeSingle(detachedEdge, '__start__', 'start');
    expect(detachedStart.startId).toBe('');

    const resetStart = setFlowchartStartNodeUseCase.execute(detachedStart, 'p2');
    expect(resetStart.startId).toBe('p2');
  });

  it('batch-deletes multiple selected nodes non-bridgingly and refuses deleting all remaining questions', () => {
    const base = createBlankWorkspaceUseCase.execute('Uji Batch Delete');
    base.draft.questions = [
      { id: 'p1', type: 'open', prompt: 'Q1', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p2' },
      { id: 'p2', type: 'open', prompt: 'Q2', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p3' },
      { id: 'p3', type: 'open', prompt: 'Q3', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p4' },
      { id: 'p4', type: 'open', prompt: 'Q4', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p5' },
      { id: 'p5', type: 'open', prompt: 'Q5', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];
    base.draft.startId = 'p1';
    base.positions = {
      p1: { x: 100, y: 100 },
      p2: { x: 300, y: 100 },
      p3: { x: 500, y: 100 },
      p4: { x: 700, y: 100 },
      p5: { x: 900, y: 100 },
    };

    const batchRes = removeFlowchartNodesBatchUseCase.execute(base, ['p1', 'p2', 'p3', 'p4']);
    expect(batchRes).not.toBeNull();
    expect(batchRes!.removedIds).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(batchRes!.snapshot.draft.questions.map((q) => q.id)).toEqual(['p5']);
    expect(batchRes!.snapshot.draft.startId).toBe('');
    expect(batchRes!.snapshot.positions).toEqual({ p5: { x: 900, y: 100 } });

    // Deleting the very last remaining node must return null
    expect(removeFlowchartNodesBatchUseCase.execute(batchRes!.snapshot, ['p5'])).toBeNull();
  });

  it('swaps two selected question nodes across order, startId, incoming/outgoing topology, and positions without cycles', () => {
    const base = createBlankWorkspaceUseCase.execute('Uji Swap Topologi');
    base.draft.startId = 'p1';
    base.draft.questions = [
      { id: 'p1', type: 'open', prompt: 'Pertanyaan 1', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p2' },
      { id: 'p2', type: 'open', prompt: 'Pertanyaan 2', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'p3' },
      { id: 'p3', type: 'open', prompt: 'Pertanyaan 3', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];
    base.positions = {
      p1: { x: 100, y: 100 },
      p2: { x: 400, y: 100 },
      p3: { x: 700, y: 100 },
    };

    const swap13 = swapFlowchartQuestionsUseCase.execute(base, 'p1', 'p3');
    expect(swap13.ok).toBe(true);
    if (!swap13.ok) return;
    expect(swap13.snapshot.draft.startId).toBe('p3');
    expect(swap13.snapshot.draft.questions.map((q) => q.id)).toEqual(['p3', 'p2', 'p1']);
    const p3After = swap13.snapshot.draft.questions[0]!;
    const p2After = swap13.snapshot.draft.questions[1]!;
    const p1After = swap13.snapshot.draft.questions[2]!;
    expect(p3After.type === 'open' ? p3After.next : '').toBe('p2');
    expect(p2After.type === 'open' ? p2After.next : '').toBe('p1');
    expect(p1After.type === 'open' ? p1After.next : '').toBe(END_NODE_ID);
    expect(swap13.snapshot.positions).toEqual({
      p1: { x: 700, y: 100 },
      p2: { x: 400, y: 100 },
      p3: { x: 100, y: 100 },
    });

    // Adjacent swap (p1 <-> p2) must cleanly reverse pointer without self-loop
    const swap12 = swapFlowchartQuestionsUseCase.execute(base, 'p1', 'p2');
    expect(swap12.ok).toBe(true);
    if (!swap12.ok) return;
    expect(swap12.snapshot.draft.startId).toBe('p2');
    const p2First = swap12.snapshot.draft.questions[0]!;
    const p1Second = swap12.snapshot.draft.questions[1]!;
    expect(p2First.type === 'open' ? p2First.next : '').toBe('p1');
    expect(p1Second.type === 'open' ? p1Second.next : '').toBe('p3');

    // Mixed open <-> binary swap keeps branches connected cleanly without cycles
    const mixed = createBlankWorkspaceUseCase.execute('Uji Swap Mixed');
    mixed.draft.startId = 'q1';
    mixed.draft.questions = [
      { id: 'q1', type: 'open', prompt: 'Intro', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: 'q2' },
      { id: 'q2', type: 'binary', prompt: 'Pilih', helper: '', promptAudioUrl: '', positiveLabel: 'Ya', positiveNext: 'q3', negativeLabel: 'Tidak', negativeNext: 'q4' },
      { id: 'q3', type: 'open', prompt: 'Pos', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
      { id: 'q4', type: 'open', prompt: 'Neg', helper: '', promptAudioUrl: '', optional: false, maxAnswerSeconds: 60, next: END_NODE_ID },
    ];
    const swapMixed = swapFlowchartQuestionsUseCase.execute(mixed, 'q2', 'q4');
    expect(swapMixed.ok).toBe(true);
    if (!swapMixed.ok) return;
    const swappedQ1 = swapMixed.snapshot.draft.questions[0]!;
    const swappedQ4 = swapMixed.snapshot.draft.questions[1]!;
    const swappedQ2 = swapMixed.snapshot.draft.questions[3]!;
    expect(swappedQ1.type === 'open' ? swappedQ1.next : '').toBe('q4');
    expect(swappedQ4.id).toBe('q4');
    expect(swappedQ4.type === 'open' ? swappedQ4.next : '').toBe('q2');
    expect(swappedQ2.id).toBe('q2');
    expect(swappedQ2.type === 'binary' ? swappedQ2.negativeNext : '').toBe(END_NODE_ID);
  });
});
