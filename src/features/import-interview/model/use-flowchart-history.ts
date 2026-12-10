'use client';

import { useCallback, useEffect, useReducer } from 'react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type { InterviewBuilderDraft } from './builder';

interface HistoryState {
  baseline: InterviewBuilderDraft;
  past: InterviewBuilderDraft[];
  present: InterviewBuilderDraft;
  future: InterviewBuilderDraft[];
}

type HistoryAction =
  | { type: 'COMMIT'; resolveNext: (current: InterviewBuilderDraft) => InterviewBuilderDraft }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'MARK_SAVED'; saved?: InterviewBuilderDraft };

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'COMMIT': {
      const next = action.resolveNext(state.present);
      if (next === state.present) return state;
      const nextPast = [...state.past, state.present].slice(
        -FLOWCHART_SIMULATION_CONFIG.MAX_HISTORY_STEPS,
      );
      return {
        ...state,
        past: nextPast,
        present: next,
        future: [],
      };
    }
    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1]!;
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future].slice(
          0,
          FLOWCHART_SIMULATION_CONFIG.MAX_HISTORY_STEPS,
        ),
      };
    }
    case 'REDO': {
      if (state.future.length === 0) return state;
      const [next, ...restFuture] = state.future;
      return {
        ...state,
        past: [...state.past, state.present].slice(
          -FLOWCHART_SIMULATION_CONFIG.MAX_HISTORY_STEPS,
        ),
        present: next!,
        future: restFuture,
      };
    }
    case 'MARK_SAVED': {
      return {
        ...state,
        baseline: action.saved ?? state.present,
      };
    }
  }
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const input = target as HTMLInputElement;
    return input.type !== 'button' && input.type !== 'submit' && input.type !== 'color';
  }
  return false;
}

export interface UseFlowchartHistoryOptions {
  initialDraft: InterviewBuilderDraft;
  enabled: boolean;
  suspendShortcuts?: boolean;
}

export interface FlowchartHistoryController {
  draft: InterviewBuilderDraft;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  undoCount: number;
  redoCount: number;
  commitDraft: (
    nextOrUpdater:
      | InterviewBuilderDraft
      | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
  ) => void;
  undo: () => void;
  redo: () => void;
  markSaved: (saved?: InterviewBuilderDraft) => void;
}

/**
 * Maintains an O(1) reference-based Undo/Redo buffer for Mode Flowchart edits
 * and captures Ctrl+Z / Ctrl+R shortcuts cleanly without triggering browser reload.
 */
export function useFlowchartHistory({
  initialDraft,
  enabled,
  suspendShortcuts = false,
}: UseFlowchartHistoryOptions): FlowchartHistoryController {
  const [state, dispatch] = useReducer(historyReducer, initialDraft, (seed) => ({
    baseline: seed,
    past: [],
    present: seed,
    future: [],
  }));

  const commitDraft = useCallback(
    (
      nextOrUpdater:
        | InterviewBuilderDraft
        | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
    ) => {
      dispatch({
        type: 'COMMIT',
        resolveNext: (current) =>
          typeof nextOrUpdater === 'function' ? nextOrUpdater(current) : nextOrUpdater,
      });
    },
    [],
  );

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'REDO' });
  }, []);

  const markSaved = useCallback((saved?: InterviewBuilderDraft) => {
    dispatch({ type: 'MARK_SAVED', saved });
  }, []);

  useEffect(() => {
    if (!enabled || suspendShortcuts) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      if (isEditableKeyboardTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          undoOrRedo('redo');
        } else {
          undoOrRedo('undo');
        }
        return;
      }

      if (key === 'r' && !event.shiftKey) {
        event.preventDefault();
        undoOrRedo('redo');
        return;
      }

      if (key === 'y' && !event.shiftKey) {
        event.preventDefault();
        undoOrRedo('redo');
      }
    };

    const undoOrRedo = (op: 'undo' | 'redo') => {
      dispatch({ type: op === 'undo' ? 'UNDO' : 'REDO' });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, suspendShortcuts]);

  const isDirty = state.present !== state.baseline;

  return {
    draft: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    isDirty,
    undoCount: state.past.length,
    redoCount: state.future.length,
    commitDraft,
    undo,
    redo,
    markSaved,
  };
}
