import { Position } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import {
  computeArrangedFlowchartLayout,
  doesRectOverlapAny,
  estimateSimpleQuestionCardHeight,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  FLOWCHART_START_NODE_ID,
  getFlowchartNodeBoxDimensions,
  getOrientationHandles,
  resolveNonOverlappingPosition,
} from './flowchart-layout-engine';

describe('flowchart-layout-engine', () => {
  it('returns directional handles and distinct dimensions for boundary vs question nodes', () => {
    expect(getOrientationHandles('horizontal')).toEqual({
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    });
    expect(getOrientationHandles('vertical')).toEqual({
      sourcePosition: Position.Bottom,
      targetPosition: Position.Top,
    });
    expect(getFlowchartNodeBoxDimensions(FLOWCHART_START_NODE_ID).width).toBeLessThan(
      FLOWCHART_QUESTION_WIDTH,
    );
    expect(getFlowchartNodeBoxDimensions('q1')).toEqual({
      width: FLOWCHART_QUESTION_WIDTH,
      height: FLOWCHART_QUESTION_HEIGHT,
    });
  });

  it('produces zero overlapping node rectangles in horizontal and vertical arrangements across branches', () => {
    const draft = createEmptyBuilderDraft();
    draft.startId = 'q1';
    draft.questions = [
      {
        id: 'q1',
        type: 'binary',
        prompt: 'Punya asuransi?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya',
        positiveNext: 'q2',
        negativeLabel: 'Tidak',
        negativeNext: 'q3',
      },
      {
        id: 'q2',
        type: 'open',
        prompt: 'Nama penyedia asuransi?',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q4',
      },
      {
        id: 'q3',
        type: 'open',
        prompt: 'Alasan belum terdaftar?',
        helper: '',
        promptAudioUrl: '',
        optional: true,
        maxAnswerSeconds: 45,
        next: 'q4',
      },
      {
        id: 'q4',
        type: 'open',
        prompt: 'Catatan tambahan?',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    for (const orientation of ['horizontal', 'vertical'] as const) {
      const { positions, reachable } = computeArrangedFlowchartLayout(draft, orientation);
      expect(reachable).toEqual(new Set(['q1', 'q2', 'q3', 'q4']));

      for (const [id, pos] of Object.entries(positions)) {
        expect(doesRectOverlapAny(id, pos, positions, 12)).toBe(false);
      }

      if (orientation === 'horizontal') {
        expect(positions[FLOWCHART_START_NODE_ID]!.x).toBeLessThan(positions.q1!.x);
        expect(positions.q1!.x).toBeLessThan(positions.q2!.x);
        expect(positions.q2!.x).toBeLessThan(positions.q4!.x);
        expect(positions.q4!.x).toBeLessThan(positions[END_NODE_ID]!.x);
      } else {
        expect(positions[FLOWCHART_START_NODE_ID]!.y).toBeLessThan(positions.q1!.y);
        expect(positions.q1!.y).toBeLessThan(positions.q2!.y);
        expect(positions.q2!.y).toBeLessThan(positions.q4!.y);
        expect(positions.q4!.y).toBeLessThan(positions[END_NODE_ID]!.y);
      }
    }
  });

  it('resolves non-overlapping spawn coordinates when preferred slot collides', () => {
    const existing = {
      q1: { x: 100, y: 100 },
    };
    const resolvedHorizontal = resolveNonOverlappingPosition(
      'q2',
      { x: 110, y: 105 },
      existing,
      'horizontal',
    );
    expect(doesRectOverlapAny('q2', resolvedHorizontal, existing, 12)).toBe(false);

    const resolvedVertical = resolveNonOverlappingPosition(
      'q2',
      { x: 110, y: 105 },
      existing,
      'vertical',
    );
    expect(doesRectOverlapAny('q2', resolvedVertical, existing, 12)).toBe(false);
  });

  it('grows simple view card heights and keeps long scientific prompts collision-free', () => {
    const longPrompt =
      'Jelaskan secara terperinci bagaimana pengalaman Bapak atau Ibu saat mengurus rujukan BPJS berjenjang di fasilitas kesehatan tingkat pertama dan rumah sakit rujukan.';
    const draft = createEmptyBuilderDraft();
    draft.startId = 'q1';
    draft.questions = [
      {
        id: 'q1',
        type: 'open',
        prompt: longPrompt,
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 120,
        next: 'q2',
      },
      {
        id: 'q2',
        type: 'binary',
        prompt: longPrompt,
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya',
        positiveNext: 'q3',
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
      },
      {
        id: 'q3',
        type: 'open',
        prompt: longPrompt,
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 120,
        next: END_NODE_ID,
      },
    ];

    const simpleHeight = estimateSimpleQuestionCardHeight(longPrompt);
    expect(simpleHeight).toBeGreaterThan(FLOWCHART_QUESTION_HEIGHT);

    const heightMap = new Map(draft.questions.map((q) => [q.id, simpleHeight] as const));
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const { positions } = computeArrangedFlowchartLayout(draft, orientation, {
        nodeViewMode: 'simple',
      });
      for (const [id, pos] of Object.entries(positions)) {
        expect(doesRectOverlapAny(id, pos, positions, 12, heightMap)).toBe(false);
      }
    }
  });
});
