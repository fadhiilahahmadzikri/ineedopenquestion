import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft } from './builder';
import { useFlowchartHistory } from './use-flowchart-history';

describe('useFlowchartHistory', () => {
  it('performs O(1) commit, Ctrl+Z undo, and Ctrl+R redo with preventDefault', () => {
    const initialDraft = createEmptyBuilderDraft();
    const { result } = renderHook(() =>
      useFlowchartHistory({ initialDraft, enabled: true, suspendShortcuts: false }),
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

    const undoEv = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true });
    act(() => {
      window.dispatchEvent(undoEv);
    });

    expect(undoEv.defaultPrevented).toBe(true);
    expect(result.current.draft.questions[0]?.nodeColor).toBeUndefined();
    expect(result.current.isDirty).toBe(false);
    expect(result.current.canRedo).toBe(true);

    const redoEv = new KeyboardEvent('keydown', { key: 'r', ctrlKey: true, cancelable: true });
    act(() => {
      window.dispatchEvent(redoEv);
    });

    expect(redoEv.defaultPrevented).toBe(true);
    expect(result.current.draft.questions[0]?.nodeColor).toBe('#f43f5e');
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.markSaved();
    });
    expect(result.current.isDirty).toBe(false);
  });

  it('suspends keyboard shortcuts when a modal or text input owns focus', () => {
    const initialDraft = createEmptyBuilderDraft();
    const { result, rerender } = renderHook(
      ({ suspendShortcuts }) =>
        useFlowchartHistory({ initialDraft, enabled: true, suspendShortcuts }),
      { initialProps: { suspendShortcuts: true } },
    );

    act(() => {
      result.current.commitDraft((curr) => ({ ...curr, title: 'Ubah Judul' }));
    });

    const suspendedUndo = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      cancelable: true,
    });
    act(() => {
      window.dispatchEvent(suspendedUndo);
    });
    expect(suspendedUndo.defaultPrevented).toBe(false);
    expect(result.current.draft.title).toBe('Ubah Judul');

    rerender({ suspendShortcuts: false });
    const textInput = document.createElement('input');
    textInput.type = 'text';
    document.body.appendChild(textInput);

    try {
      act(() => {
        fireEvent.keyDown(textInput, { key: 'z', ctrlKey: true });
      });
      expect(result.current.draft.title).toBe('Ubah Judul');
    } finally {
      document.body.removeChild(textInput);
    }
  });
});
