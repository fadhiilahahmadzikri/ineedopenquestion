'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type { InterviewBuilderDraft } from './builder';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';

export interface FlowchartHistoryEntry {
  id: number;
  snapshot: FlowchartWorkspaceSnapshot;
  actionLabel: string;
  kind: FlowchartHistoryActionMeta['kind'];
}

interface HistoryState {
  baselineSnapshot: FlowchartWorkspaceSnapshot;
  baselineEntry: FlowchartHistoryEntry;
  past: FlowchartHistoryEntry[];
  present: FlowchartHistoryEntry;
  future: FlowchartHistoryEntry[];
  nextId: number;
}

type HistoryAction =
  | {
      type: 'COMMIT_SNAPSHOT';
      resolveNext: (current: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot;
      meta?: FlowchartHistoryActionMeta;
    }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'JUMP_TO_INDEX'; index: number }
  | { type: 'MARK_SAVED'; saved?: FlowchartWorkspaceSnapshot };

function toDefaultSnapshot(draft: InterviewBuilderDraft): FlowchartWorkspaceSnapshot {
  return {
    draft,
    positions: draft.flowchartPositions ?? {},
    orientation: draft.flowchartOrientation ?? 'horizontal',
    arrowStyle: draft.flowchartArrowStyle ?? 'orthogonal',
    edgePattern: draft.flowchartEdgePattern ?? 'dashed',
    animateEdges: draft.flowchartAnimateEdges ?? true,
  };
}

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'COMMIT_SNAPSHOT': {
      const nextSnapshot = action.resolveNext(state.present.snapshot);
      if (nextSnapshot === state.present.snapshot) return state;
      const entry: FlowchartHistoryEntry = {
        id: state.nextId,
        snapshot: nextSnapshot,
        actionLabel: action.meta?.actionLabel ?? 'Perubahan flowchart',
        kind: action.meta?.kind ?? 'workspace',
      };
      const nextPast = [...state.past, state.present].slice(
        -FLOWCHART_SIMULATION_CONFIG.MAX_HISTORY_STEPS,
      );
      return {
        ...state,
        past: nextPast,
        present: entry,
        future: [],
        nextId: state.nextId + 1,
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
    case 'JUMP_TO_INDEX': {
      const timeline = [...state.past, state.present, ...state.future];
      const clamped = Math.max(0, Math.min(action.index, timeline.length - 1));
      const currentIdx = state.past.length;
      if (clamped === currentIdx || !timeline[clamped]) return state;
      return {
        ...state,
        past: timeline.slice(0, clamped),
        present: timeline[clamped]!,
        future: timeline.slice(clamped + 1),
      };
    }
    case 'MARK_SAVED': {
      const savedSnap = action.saved ?? state.present.snapshot;
      const nextBaseline: FlowchartHistoryEntry = {
        id: state.nextId,
        snapshot: savedSnap,
        actionLabel: 'Kondisi tersimpan',
        kind: 'workspace',
      };
      return {
        ...state,
        baselineSnapshot: savedSnap,
        baselineEntry: nextBaseline,
        past: [],
        present: nextBaseline,
        future: [],
        nextId: state.nextId + 1,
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
  initialSnapshot?: FlowchartWorkspaceSnapshot;
  baselineSnapshot?: FlowchartWorkspaceSnapshot;
  restoredDirtyOnInit?: boolean;
  enabled: boolean;
  suspendShortcuts?: boolean | (() => boolean);
  onKeyboardHistoryAction?: () => void;
}

export interface FlowchartHistoryController {
  draft: InterviewBuilderDraft;
  snapshot: FlowchartWorkspaceSnapshot;
  baselineSnapshot: FlowchartWorkspaceSnapshot;
  timelineEntries: readonly FlowchartHistoryEntry[];
  activeTimelineIndex: number;
  previewIndex: number | null;
  previewEntry: FlowchartHistoryEntry | null;
  setPreviewIndex: (index: number | null) => void;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  undoCount: number;
  redoCount: number;
  unsavedActionCount: number;
  commitSnapshot: (
    nextOrUpdater:
      | FlowchartWorkspaceSnapshot
      | ((current: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  commitDraft: (
    nextOrUpdater:
      | InterviewBuilderDraft
      | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  undo: () => void;
  redo: () => void;
  jumpToIndex: (index: number) => void;
  markSaved: (saved?: FlowchartWorkspaceSnapshot) => void;
}

/**
 * Maintains an O(1) snapshot Undo/Redo timeline covering diagram coordinates, layout orientation,
 * arrow styles, and question CRUD, with live non-destructive history preview and bulk jump.
 */
export function useFlowchartHistory({
  initialDraft,
  initialSnapshot,
  baselineSnapshot,
  restoredDirtyOnInit = false,
  enabled,
  suspendShortcuts = false,
  onKeyboardHistoryAction,
}: UseFlowchartHistoryOptions): FlowchartHistoryController {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const keyboardActionRef = useRef(onKeyboardHistoryAction);
  const suspendCheckRef = useRef(suspendShortcuts);

  useEffect(() => {
    keyboardActionRef.current = onKeyboardHistoryAction;
    suspendCheckRef.current = suspendShortcuts;
  }, [onKeyboardHistoryAction, suspendShortcuts]);

  const [state, dispatch] = useReducer(historyReducer, undefined, (): HistoryState => {
    const fallbackSnap = initialSnapshot ?? toDefaultSnapshot(initialDraft);
    const baseSnap = baselineSnapshot ?? fallbackSnap;
    const presentSnap = fallbackSnap;
    const baseEntry: FlowchartHistoryEntry = {
      id: 0,
      snapshot: baseSnap,
      actionLabel: 'Kondisi awal',
      kind: 'workspace',
    };
    if (restoredDirtyOnInit && presentSnap !== baseSnap) {
      const restoredEntry: FlowchartHistoryEntry = {
        id: 1,
        snapshot: presentSnap,
        actionLabel: 'Pulihkan draf sesi sebelumnya',
        kind: 'workspace',
      };
      return {
        baselineSnapshot: baseSnap,
        baselineEntry: baseEntry,
        past: [baseEntry],
        present: restoredEntry,
        future: [],
        nextId: 2,
      };
    }
    return {
      baselineSnapshot: baseSnap,
      baselineEntry: baseEntry,
      past: [],
      present: { ...baseEntry, snapshot: presentSnap },
      future: [],
      nextId: 1,
    };
  });

  const commitSnapshot = useCallback(
    (
      nextOrUpdater:
        | FlowchartWorkspaceSnapshot
        | ((current: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot),
      meta?: FlowchartHistoryActionMeta,
    ) => {
      setPreviewIndex(null);
      dispatch({
        type: 'COMMIT_SNAPSHOT',
        resolveNext: (current) =>
          typeof nextOrUpdater === 'function' ? nextOrUpdater(current) : nextOrUpdater,
        meta,
      });
    },
    [],
  );

  const commitDraft = useCallback(
    (
      nextOrUpdater:
        | InterviewBuilderDraft
        | ((current: InterviewBuilderDraft) => InterviewBuilderDraft),
      meta?: FlowchartHistoryActionMeta,
    ) => {
      commitSnapshot(
        (current) => {
          const nextDraft =
            typeof nextOrUpdater === 'function' ? nextOrUpdater(current.draft) : nextOrUpdater;
          if (nextDraft === current.draft) return current;
          return {
            ...current,
            draft: nextDraft,
          };
        },
        meta ?? { actionLabel: 'Ubah data pertanyaan', kind: 'question' },
      );
    },
    [commitSnapshot],
  );

  const undo = useCallback(() => {
    setPreviewIndex(null);
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    setPreviewIndex(null);
    dispatch({ type: 'REDO' });
  }, []);

  const jumpToIndex = useCallback((index: number) => {
    setPreviewIndex(null);
    dispatch({ type: 'JUMP_TO_INDEX', index });
  }, []);

  const markSaved = useCallback((saved?: FlowchartWorkspaceSnapshot) => {
    setPreviewIndex(null);
    dispatch({ type: 'MARK_SAVED', saved });
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const check = suspendCheckRef.current;
      const isSuspended = typeof check === 'function' ? check() : Boolean(check);
      if (isSuspended || event.defaultPrevented || event.altKey) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      if (isEditableKeyboardTarget(event.target)) return;

      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        setPreviewIndex(null);
        keyboardActionRef.current?.();
        dispatch({ type: event.shiftKey ? 'REDO' : 'UNDO' });
        return;
      }

      if ((key === 'r' || key === 'y') && !event.shiftKey) {
        event.preventDefault();
        setPreviewIndex(null);
        keyboardActionRef.current?.();
        dispatch({ type: 'REDO' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);

  const timelineEntries = useMemo(
    () => [...state.past, state.present, ...state.future],
    [state.future, state.past, state.present],
  );
  const activeTimelineIndex = state.past.length;
  const previewEntry =
    previewIndex !== null && timelineEntries[previewIndex] && previewIndex !== activeTimelineIndex
      ? timelineEntries[previewIndex]!
      : null;

  const isDirty = state.present.snapshot !== state.baselineSnapshot;

  return {
    draft: state.present.snapshot.draft,
    snapshot: state.present.snapshot,
    baselineSnapshot: state.baselineSnapshot,
    timelineEntries,
    activeTimelineIndex,
    previewIndex,
    previewEntry,
    setPreviewIndex,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    isDirty,
    undoCount: state.past.length,
    redoCount: state.future.length,
    unsavedActionCount: state.past.length,
    commitSnapshot,
    commitDraft,
    undo,
    redo,
    jumpToIndex,
    markSaved,
  };
}
