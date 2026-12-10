import { describe, expect, it } from 'vitest';
import {
  builderDraftToDefinition,
  countInterviewBuilderUnsavedChanges,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  END_NODE_ID,
  removeBuilderQuestionAtIndex,
  type InterviewBuilderDraft,
} from './builder';
import { reconcilePumlToDraft } from './reconcile-puml.use-case';
import {
  buildFlowchartGraph,
  computeConvergingTargetOffset,
  FLOWCHART_START_NODE_ID,
} from './interview-flowchart';
import {
  applyFlowchartEdgeChange,
  findFlowchartNodeAtPoint,
  findOverlappingQuestionNode,
  resolveFlowchartEdgeSourcePoint,
  swapQuestionsOrder,
  validateFlowchartConnection,
} from './interview-flowchart-mutations';

function makeBranchingDraft(): InterviewBuilderDraft {
  const base = createEmptyBuilderDraft();
  return {
    ...base,
    title: 'Survei Klinik',
    slug: 'survei-klinik',
    startId: 'q1',
    questions: [
      {
        id: 'q1',
        type: 'binary',
        prompt: 'Pernah menggunakan pendaftaran online?',
        helper: 'Jawab sesuai pengalaman',
        promptAudioUrl: '',
        positiveLabel: 'Pernah',
        positiveNext: 'q2',
        negativeLabel: 'Belum',
        negativeNext: 'q3',
      },
      {
        id: 'q2',
        type: 'open',
        prompt: 'Bagian mana yang paling membantu?',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 90,
        next: 'q3',
      },
      {
        id: 'q3',
        type: 'open',
        prompt: 'Saran perbaikan layanan?',
        helper: '',
        promptAudioUrl: '',
        optional: true,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ],
  };
}

describe('interview-flowchart model', () => {
  it('builds start, ordered question nodes, end anchor, and branch edges with increasing DAG columns', () => {
    const draft = makeBranchingDraft();
    const { nodes, edges } = buildFlowchartGraph(draft);

    expect(nodes.map((n) => n.id)).toEqual([FLOWCHART_START_NODE_ID, 'q1', 'q2', 'q3', END_NODE_ID]);
    expect(edges).toHaveLength(5);

    const posById = new Map(nodes.map((n) => [n.id, n.position]));
    expect(posById.get(FLOWCHART_START_NODE_ID)!.x).toBeLessThan(posById.get('q1')!.x);
    expect(posById.get('q1')!.x).toBeLessThan(posById.get('q2')!.x);
    expect(posById.get('q2')!.x).toBeLessThan(posById.get('q3')!.x);
    expect(posById.get('q3')!.x).toBeLessThan(posById.get(END_NODE_ID)!.x);
  });

  it('rejects self-loops, direct start-to-end shortcuts, and cycles while permitting valid DAG rewires', () => {
    const draft = makeBranchingDraft();

    const selfLoop = validateFlowchartConnection(draft, {
      source: 'q2',
      sourceHandle: 'next',
      target: 'q2',
    });
    expect(selfLoop.ok).toBe(false);

    const startToEnd = validateFlowchartConnection(draft, {
      source: FLOWCHART_START_NODE_ID,
      sourceHandle: 'start',
      target: END_NODE_ID,
    });
    expect(startToEnd.ok).toBe(false);

    const cycle = validateFlowchartConnection(draft, {
      source: 'q3',
      sourceHandle: 'next',
      target: 'q1',
    });
    expect(cycle.ok).toBe(false);
    if (!cycle.ok) {
      expect(cycle.reason).toContain('lingkaran');
    }

    const validSkip = validateFlowchartConnection(draft, {
      source: 'q1',
      sourceHandle: 'positiveNext',
      target: END_NODE_ID,
    });
    expect(validSkip.ok).toBe(true);
    if (validSkip.ok) {
      const updated = applyFlowchartEdgeChange(draft, validSkip.change);
      expect(updated.questions[0]?.type === 'binary' && updated.questions[0].positiveNext).toBe(
        END_NODE_ID,
      );
      expect(updated.questions[0]?.type === 'binary' && updated.questions[0].negativeNext).toBe(
        'q3',
      );
    }

    const startRewire = validateFlowchartConnection(draft, {
      source: FLOWCHART_START_NODE_ID,
      sourceHandle: 'start',
      target: 'q2',
    });
    expect(startRewire.ok).toBe(true);
    if (startRewire.ok) {
      const rewired = applyFlowchartEdgeChange(draft, startRewire.change);
      expect(rewired.startId).toBe('q2');
      const { nodes } = buildFlowchartGraph(rewired);
      const q1Node = nodes.find((n) => n.id === 'q1');
      expect(q1Node?.type === 'question' && q1Node.data.unreachable).toBe(true);
    }
  });

  it('swaps question array order while keeping IDs/routing intact and reports dirty diff', () => {
    const draft = makeBranchingDraft();
    const swappedQuestions = swapQuestionsOrder(draft.questions, 'q3', 'q1');

    expect(swappedQuestions.map((q) => q.id)).toEqual(['q3', 'q2', 'q1']);
    expect(swappedQuestions[2]?.type === 'binary' && swappedQuestions[2].positiveNext).toBe('q2');

    const unsaved = countInterviewBuilderUnsavedChanges({
      baselineDraft: draft,
      currentDraft: { ...draft, questions: swappedQuestions },
      baselineDestIds: [],
      currentDestIds: [],
    });
    expect(unsaved).toBeGreaterThan(0);
  });

  it('detects overlapping drop target question nodes cleanly', () => {
    const draft = makeBranchingDraft();
    const { nodes } = buildFlowchartGraph(draft);
    const q1 = nodes.find((n) => n.id === 'q1')!;
    const q3 = nodes.find((n) => n.id === 'q3')!;

    const movedQ3 = {
      ...q3,
      position: { x: q1.position.x + 8, y: q1.position.y + 6 },
    };

    const hit = findOverlappingQuestionNode(movedQ3, [
      ...nodes.filter((n) => n.id !== 'q3'),
      movedQ3,
    ]);
    expect(hit?.id).toBe('q1');

    const noHit = findOverlappingQuestionNode(q3, nodes);
    expect(noHit).toBeNull();
  });

  it('separates converging edges, supports node-body hit detection, toggles edge animation, and repairs links on delete', () => {
    const draft = makeBranchingDraft();
    const { nodes, edges } = buildFlowchartGraph(draft, undefined, { animatedEdges: true });

    const convergingToQ3 = edges.filter((e) => e.target === 'q3');
    expect(convergingToQ3).toHaveLength(2);
    expect(convergingToQ3.map((e) => e.data?.targetSlotIndex)).toEqual([0, 1]);
    expect(convergingToQ3.every((e) => e.data?.targetSlotCount === 2 && e.animated)).toBe(true);

    const firstOffset = computeConvergingTargetOffset(0, 2);
    const secondOffset = computeConvergingTargetOffset(1, 2);
    expect(firstOffset.targetOffsetY).toBeLessThan(secondOffset.targetOffsetY);
    expect(firstOffset.stepOffset).toBeLessThan(secondOffset.stepOffset);

    const solidGraph = buildFlowchartGraph(draft, undefined, { animatedEdges: false });
    expect(solidGraph.edges.every((e) => !e.animated)).toBe(true);

    const q1 = nodes.find((n) => n.id === 'q1')!;
    const q2 = nodes.find((n) => n.id === 'q2')!;
    const hitAnywhereOnQ2 = findFlowchartNodeAtPoint(
      { x: q2.position.x + 190, y: q2.position.y + 42 },
      nodes,
      'q1',
    );
    expect(hitAnywhereOnQ2?.id).toBe('q2');

    const sourcePt = resolveFlowchartEdgeSourcePoint(q1, 'negativeNext');
    expect(sourcePt.x).toBeGreaterThan(q1.position.x);
    expect(sourcePt.y).toBeGreaterThan(q1.position.y);

    const trimmed = removeBuilderQuestionAtIndex(draft, 1);
    expect(trimmed.questions.map((q) => q.id)).toEqual(['q1', 'q3']);
    expect(trimmed.questions[0]?.type === 'binary' && trimmed.questions[0].positiveNext).toBe('q3');
  });

  it('preserves custom nodeColor across builder round-trip and PUML reconciliation', () => {
    const draft = makeBranchingDraft();
    draft.questions[0] = { ...draft.questions[0]!, nodeColor: '#e11d48' };

    const definition = builderDraftToDefinition(draft);
    const roundTripped = definitionToBuilderDraft(definition);
    expect(roundTripped.questions[0]?.nodeColor).toBe('#e11d48');

    const pumlPlan = reconcilePumlToDraft({
      rawText: `@startuml
title Survei Klinik
[*] --> q1
state "Pertanyaan baru" as q1 <<open>>
q1 --> [*]
@enduml`,
      currentDraft: roundTripped,
    });
    expect(pumlPlan.isReady).toBe(true);
    expect(pumlPlan.nextDraft?.questions[0]?.nodeColor).toBe('#e11d48');
  });

  it('persists custom flowchartEdgeColors across definition round-trip, graph projection, PUML reconciliation, and reset cleanup', () => {
    const draft = makeBranchingDraft();
    draft.flowchartEdgeColors = {
      start: '#0ea5e9',
      next: '#ec4899',
      positiveNext: '#8b5cf6',
      negativeNext: '#ef4444',
      disabled: '#6b7280',
    };

    const definition = builderDraftToDefinition(draft);
    expect(definition.settings.flowchart?.edgeColors).toEqual({
      start: '#0ea5e9',
      next: '#ec4899',
      positiveNext: '#8b5cf6',
      negativeNext: '#ef4444',
      disabled: '#6b7280',
    });

    const roundTripped = definitionToBuilderDraft(definition);
    expect(roundTripped.flowchartEdgeColors).toEqual(definition.settings.flowchart?.edgeColors);

    const { edges } = buildFlowchartGraph(roundTripped);
    expect(edges.find((e) => e.sourceHandle === 'start')?.data?.strokeColor).toBe('#0ea5e9');
    expect(edges.find((e) => e.sourceHandle === 'next')?.data?.strokeColor).toBe('#ec4899');
    expect(edges.find((e) => e.sourceHandle === 'positiveNext')?.data?.strokeColor).toBe('#8b5cf6');
    expect(edges.find((e) => e.sourceHandle === 'negativeNext')?.data?.strokeColor).toBe('#ef4444');

    const pumlPlan = reconcilePumlToDraft({
      rawText: `@startuml
title Survei Klinik
[*] --> q1
state "Pertanyaan baru" as q1 <<open>>
q1 --> [*]
@enduml`,
      currentDraft: roundTripped,
    });
    expect(pumlPlan.isReady).toBe(true);
    expect(pumlPlan.nextDraft?.flowchartEdgeColors).toEqual(roundTripped.flowchartEdgeColors);
  });
});
