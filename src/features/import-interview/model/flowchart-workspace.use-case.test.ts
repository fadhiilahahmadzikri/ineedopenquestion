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
});
