import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft } from './builder';
import { useFlowchartHistory } from './use-flowchart-history';

describe('useFlowchartHistory', () => {
  it('performs O(1) commit, undo, redo, and markSaved cleanly', () => {
    const initialDraft = createEmptyBuilderDraft();
    const { result } = renderHook(() =>
      useFlowchartHistory({ initialDraft }),
    );

    expect(result.current.isDirty).toBe(false);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);

    act(() => {
      result.current.commitDraft((curr) => ({
        ...curr,
        questions: curr.questions.map((q, idx) =>
          idx === 0 ? { ...q, nodeColor: '#f43f5e' } : q,
        ),
      }));
    });

    expect(result.current.isDirty).toBe(true);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.draft.questions[0]?.nodeColor).toBe('#f43f5e');

    act(() => {
      result.current.undo();
    });

    expect(result.current.draft.questions[0]?.nodeColor).toBeUndefined();
    expect(result.current.isDirty).toBe(false);
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.redo();
    });

    expect(result.current.draft.questions[0]?.nodeColor).toBe('#f43f5e');
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.markSaved();
    });
    expect(result.current.isDirty).toBe(false);
  });

  it('tracks node positions across undo/redo, supports non-mutating hover preview, and reversible jumpToIndex', () => {
    const initialDraft = createEmptyBuilderDraft();
    const { result } = renderHook(() =>
      useFlowchartHistory({ initialDraft }),
    );

    act(() => {
      result.current.commitSnapshot(
        (curr) => ({
          ...curr,
          positions: { ...curr.positions, q1: { x: 420, y: 180 } },
        }),
        { actionLabel: 'Geser node #1 ke kanan', kind: 'move' },
      );
    });
    act(() => {
      result.current.commitSnapshot(
        (curr) => ({
          ...curr,
          orientation: 'vertical',
        }),
        { actionLabel: 'Ubah orientasi vertikal', kind: 'layout' },
      );
    });

    expect(result.current.unsavedActionCount).toBe(2);
    expect(result.current.timelineEntries).toHaveLength(3);
    expect(result.current.snapshot.positions.q1).toEqual({ x: 420, y: 180 });
    expect(result.current.snapshot.orientation).toBe('vertical');

    // Hover preview at index 1 must NOT alter active snapshot
    act(() => {
      result.current.setPreviewIndex(1);
    });
    expect(result.current.previewEntry?.actionLabel).toBe('Geser node #1 ke kanan');
    expect(result.current.snapshot.orientation).toBe('vertical');

    // Revert 1 step via undo(), then redo()
    act(() => {
      result.current.undo();
    });
    expect(result.current.snapshot.orientation).toBe('horizontal');
    expect(result.current.snapshot.positions.q1).toEqual({ x: 420, y: 180 });

    act(() => {
      result.current.redo();
    });
    expect(result.current.snapshot.orientation).toBe('vertical');

    // Reversible timeline jump back to baseline (index 0) leaves redo steps intact
    act(() => {
      result.current.jumpToIndex(0);
    });
    expect(result.current.unsavedActionCount).toBe(0);
    expect(result.current.redoCount).toBe(2);
    expect(result.current.snapshot.positions.q1).toBeUndefined();
  });
});
