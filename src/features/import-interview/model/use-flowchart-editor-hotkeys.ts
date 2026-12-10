'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ReactFlowInstance } from '@xyflow/react';
import { toast } from 'sonner';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import {
  APP_HOTKEYS,
  hasTextSelection,
  useHotkey,
  useHotkeys,
  type EditorApi,
} from '@/shared/hotkeys';
import { useHotkeyCheatSheetControl } from '@/shared/ui/app-hotkeys-provider';
import {
  cloneQuestionsFromClipboard,
  createFlowchartClipboard,
  nudgeFlowchartPositions,
  type FlowchartClipboardPayload,
} from './flowchart-clipboard';
import type { FlowchartWorkspaceSnapshot } from './flowchart-diff';
import { resolveFlowchartViewportMotionMs } from './flowchart-workspace-decorations';
import { removeFlowchartNodesBatchUseCase } from './flowchart-workspace-actions';
import type {
  FlowchartEdge,
  FlowchartNode,
  FlowchartSourceHandle,
} from './interview-flowchart';
import type { FlowchartHistoryController } from './use-flowchart-history';
import type { FlowchartPositionTransitionMode } from './use-flowchart-position-tween';
import type { FlowchartCanvasInteractionMode } from './use-flowchart-selection-and-palette';
import type { FlowchartViewModesController } from './use-flowchart-view-modes';

interface UseFlowchartEditorHotkeysOptions {
  reactFlow: ReactFlowInstance<FlowchartNode, FlowchartEdge>;
  activeSnapshot: FlowchartWorkspaceSnapshot;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  selectedQuestionIds: readonly string[];
  selectedNodeIds: readonly string[];
  selectedEdgeIds: readonly string[];
  setInteractionMode: (mode: FlowchartCanvasInteractionMode) => void;
  selectAllElements: () => void;
  clearSelection: () => void;
  selectQuestionIds: (ids: readonly string[]) => void;
  handleBatchDeleteQuestions: (questionIds: readonly string[]) => boolean;
  handleBatchDetachEdges: (
    edgesToDetach: ReadonlyArray<{ sourceId: string; sourceHandle: FlowchartSourceHandle }>,
  ) => void;
  history: FlowchartHistoryController;
  viewModes: FlowchartViewModesController;
  onSaveToForm: () => void;
  onToggleSearch?: () => void;
  clearContextMenu: () => void;
  setTransitionMode: (mode: FlowchartPositionTransitionMode) => void;
  interactionsLocked: boolean;
  suspendCanvasHotkeys: boolean;
  hasOpenFloatingDrawer: boolean;
}

const NUDGE_STEP = FLOWCHART_SIMULATION_CONFIG.NUDGE_STEP_PX;
const NUDGE_SHIFT_STEP = FLOWCHART_SIMULATION_CONFIG.NUDGE_SHIFT_STEP_PX;

/**
 * Implements the flowchart EditorApi port and migrates every canvas/navigation/edit
 * keyboard shortcut onto @tanstack/react-hotkeys with overlay suspension & text guards.
 */
export function useFlowchartEditorHotkeys({
  reactFlow,
  activeSnapshot,
  edges,
  selectedQuestionIds,
  selectedNodeIds,
  selectedEdgeIds,
  setInteractionMode,
  selectAllElements,
  clearSelection,
  selectQuestionIds,
  handleBatchDeleteQuestions,
  handleBatchDetachEdges,
  history,
  viewModes,
  onSaveToForm,
  onToggleSearch,
  clearContextMenu,
  setTransitionMode,
  interactionsLocked,
  suspendCanvasHotkeys,
  hasOpenFloatingDrawer,
}: UseFlowchartEditorHotkeysOptions): EditorApi {
  const { openCheatSheet } = useHotkeyCheatSheetControl();
  const clipboardRef = useRef<FlowchartClipboardPayload | null>(null);

  const latestPayload = {
    reactFlow,
    activeSnapshot,
    edges,
    selectedQuestionIds,
    selectedNodeIds,
    selectedEdgeIds,
    setInteractionMode,
    selectAllElements,
    clearSelection,
    selectQuestionIds,
    handleBatchDeleteQuestions,
    handleBatchDetachEdges,
    history,
    viewModes,
    onSaveToForm,
    onToggleSearch,
    clearContextMenu,
    setTransitionMode,
    openCheatSheet,
  };
  const latestRef = useRef(latestPayload);

  useEffect(() => {
    latestRef.current = latestPayload;
  });

  const editorApi = useMemo<EditorApi>(
    () => ({
      getSelection: () => ({
        nodeIds: latestRef.current.selectedNodeIds,
        edgeIds: latestRef.current.selectedEdgeIds,
      }),
      hasSelection: () =>
        latestRef.current.selectedNodeIds.length > 0 ||
        latestRef.current.selectedEdgeIds.length > 0,
      selectAll: () => {
        latestRef.current.selectAllElements();
      },
      clearSelection: () => {
        latestRef.current.clearSelection();
      },
      copy: () => {
        const cur = latestRef.current;
        const payload = createFlowchartClipboard(cur.activeSnapshot, cur.selectedQuestionIds);
        if (!payload) return;
        clipboardRef.current = payload;
        toast.success(`${payload.items.length} node pertanyaan disalin ke papan klip studio.`);
      },
      cut: () => {
        const cur = latestRef.current;
        const payload = createFlowchartClipboard(cur.activeSnapshot, cur.selectedQuestionIds);
        if (!payload) return;
        const removal = removeFlowchartNodesBatchUseCase.execute(
          cur.activeSnapshot,
          cur.selectedQuestionIds,
        );
        if (!removal) {
          toast.error('Minimal harus menyisakan satu pertanyaan aktif di wawancara.');
          return;
        }
        clipboardRef.current = payload;
        cur.clearContextMenu();
        cur.setTransitionMode('instant');
        cur.history.commitSnapshot(removal.snapshot, {
          actionLabel: `Potong ${removal.removedIds.length} node terpilih`,
          kind: 'question',
        });
        cur.clearSelection();
        toast.success(`${removal.removedIds.length} node dipindahkan ke papan klip.`);
      },
      paste: () => {
        const cur = latestRef.current;
        const payload = clipboardRef.current;
        if (!payload || payload.items.length === 0) return;
        const pasted = cloneQuestionsFromClipboard(cur.activeSnapshot, payload);
        if (!pasted) return;
        clipboardRef.current = { ...payload, pasteCount: payload.pasteCount + 1 };
        cur.clearContextMenu();
        cur.setTransitionMode('instant');
        cur.history.commitSnapshot(pasted.snapshot, {
          actionLabel: `Tempel ${pasted.createdIds.length} node`,
          kind: 'question',
        });
        cur.selectQuestionIds(pasted.createdIds);
        const firstId = pasted.createdIds[0];
        if (firstId) {
          requestAnimationFrame(() => {
            const node = cur.reactFlow.getNode?.(firstId);
            if (node) {
              void cur.reactFlow.setCenter?.(
                node.position.x + 112,
                node.position.y + 38,
                {
                  zoom: Math.max(cur.reactFlow.getZoom?.() ?? 0.9, 0.85),
                  duration: resolveFlowchartViewportMotionMs(240),
                },
              );
            }
          });
        }
      },
      duplicate: () => {
        const cur = latestRef.current;
        const payload = createFlowchartClipboard(cur.activeSnapshot, cur.selectedQuestionIds);
        if (!payload) return;
        const duplicated = cloneQuestionsFromClipboard(cur.activeSnapshot, payload, 1);
        if (!duplicated) return;
        cur.clearContextMenu();
        cur.setTransitionMode('instant');
        cur.history.commitSnapshot(duplicated.snapshot, {
          actionLabel: `Duplikasi ${duplicated.createdIds.length} node`,
          kind: 'question',
        });
        cur.selectQuestionIds(duplicated.createdIds);
      },
      canPaste: () => Boolean(clipboardRef.current && clipboardRef.current.items.length > 0),
      deleteSelection: () => {
        const cur = latestRef.current;
        if (cur.selectedQuestionIds.length > 0) {
          cur.handleBatchDeleteQuestions(cur.selectedQuestionIds);
          return;
        }
        if (cur.selectedEdgeIds.length === 0) return;
        const selectedEdgeSet = new Set(cur.selectedEdgeIds);
        const detachItems = cur.edges
          .filter((edge) => selectedEdgeSet.has(edge.id))
          .map((edge) => ({
            sourceId: edge.source,
            sourceHandle: edge.data?.sourceHandleKind,
          }))
          .filter(
            (item): item is { sourceId: string; sourceHandle: FlowchartSourceHandle } =>
              Boolean(item.sourceHandle),
          );
        if (detachItems.length > 0) {
          cur.handleBatchDetachEdges(detachItems);
        }
      },
      nudgeSelection: (dx: number, dy: number) => {
        const cur = latestRef.current;
        if (cur.selectedNodeIds.length === 0) return;
        const targets = [...cur.selectedNodeIds];
        cur.setTransitionMode('instant');
        cur.history.commitSnapshot(
          (snap) => nudgeFlowchartPositions(snap, targets, dx, dy),
          { actionLabel: 'Geser node dengan panah', kind: 'move' },
        );
      },
      undo: () => {
        const cur = latestRef.current;
        if (!cur.history.canUndo) return;
        cur.clearContextMenu();
        cur.setTransitionMode('undo-redo');
        cur.history.undo();
      },
      redo: () => {
        const cur = latestRef.current;
        if (!cur.history.canRedo) return;
        cur.clearContextMenu();
        cur.setTransitionMode('undo-redo');
        cur.history.redo();
      },
      canUndo: () => latestRef.current.history.canUndo,
      canRedo: () => latestRef.current.history.canRedo,
      zoomIn: () => {
        void latestRef.current.reactFlow.zoomIn?.({
          duration: resolveFlowchartViewportMotionMs(180),
        });
      },
      zoomOut: () => {
        void latestRef.current.reactFlow.zoomOut?.({
          duration: resolveFlowchartViewportMotionMs(180),
        });
      },
      zoomToFit: () => {
        void latestRef.current.reactFlow.fitView?.({
          padding: 0.18,
          duration: resolveFlowchartViewportMotionMs(240),
        });
      },
      zoomToActual: () => {
        void latestRef.current.reactFlow.zoomTo?.(1, {
          duration: resolveFlowchartViewportMotionMs(200),
        });
      },
      setTool: (tool) => {
        latestRef.current.setInteractionMode(tool);
      },
      save: () => {
        if (!latestRef.current.history.isDirty) return;
        latestRef.current.onSaveToForm();
      },
      isCleanViewActive: () => latestRef.current.viewModes.canvasChromeMode === 'clean',
      toggleMinimap: () => {
        latestRef.current.viewModes.toggleMinimap();
      },
      toggleSimpleView: () => {
        latestRef.current.viewModes.toggleSimpleView();
      },
      toggleCleanView: () => {
        latestRef.current.viewModes.toggleCleanView();
      },
      exitCleanView: () => {
        latestRef.current.viewModes.exitCleanView();
      },
      openShortcuts: () => {
        latestRef.current.openCheatSheet();
      },
      openSearch: () => {
        latestRef.current.onToggleSearch?.();
      },
    }),
    [],
  );

  const canvasActive = !interactionsLocked && !suspendCanvasHotkeys;
  const hasSelection = selectedNodeIds.length > 0 || selectedEdgeIds.length > 0;
  const isCleanActive = viewModes.canvasChromeMode === 'clean';
  const canEscapeConsumeCanvas =
    canvasActive && !hasOpenFloatingDrawer && (isCleanActive || hasSelection);

  const nudgeStep = useCallback(
    (dx: number, dy: number) => {
      editorApi.nudgeSelection(dx, dy);
    },
    [editorApi],
  );

  useHotkey(APP_HOTKEYS['flowchart.save'], () => editorApi.save?.(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.search'], () => editorApi.openSearch?.(), {
    enabled: canvasActive,
    preventDefault: true,
  });
  useHotkey(APP_HOTKEYS['flowchart.undo'], () => editorApi.undo(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.redo'], () => editorApi.redo(), {
    enabled: canvasActive,
  });
  useHotkey(
    APP_HOTKEYS['flowchart.copy'],
    (event) => {
      if (hasTextSelection() || !editorApi.hasSelection()) return;
      event.preventDefault();
      editorApi.copy();
    },
    { enabled: canvasActive, preventDefault: false },
  );
  useHotkey(
    APP_HOTKEYS['flowchart.cut'],
    (event) => {
      if (hasTextSelection() || !editorApi.hasSelection()) return;
      event.preventDefault();
      editorApi.cut();
    },
    { enabled: canvasActive, preventDefault: false },
  );
  useHotkey(APP_HOTKEYS['flowchart.paste'], () => editorApi.paste(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.duplicate'], () => editorApi.duplicate(), {
    enabled: canvasActive && selectedQuestionIds.length > 0,
  });
  useHotkey(APP_HOTKEYS['flowchart.delete'], () => editorApi.deleteSelection(), {
    enabled: canvasActive && hasSelection,
    ignoreInputs: true,
  });
  useHotkey(APP_HOTKEYS['flowchart.selectAll'], () => editorApi.selectAll(), {
    enabled: canvasActive,
  });
  useHotkey(
    APP_HOTKEYS['flowchart.clearSelection'],
    () => {
      if (editorApi.isCleanViewActive?.()) {
        editorApi.exitCleanView?.();
        return;
      }
      editorApi.clearSelection();
    },
    {
      enabled: canEscapeConsumeCanvas,
      capture: true,
      stopPropagation: true,
      preventDefault: true,
      conflictBehavior: 'allow',
    },
  );
  useHotkey(APP_HOTKEYS['flowchart.zoomIn'], () => editorApi.zoomIn(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.zoomOut'], () => editorApi.zoomOut(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.zoomFit'], () => editorApi.zoomToFit(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.zoomActual'], () => editorApi.zoomToActual(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.toolSelect'], () => editorApi.setTool?.('select'), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.toolHand'], () => editorApi.setTool?.('hand'), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.toggleMinimap'], () => editorApi.toggleMinimap?.(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.toggleSimpleView'], () => editorApi.toggleSimpleView?.(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['flowchart.toggleCleanView'], () => editorApi.toggleCleanView?.(), {
    enabled: canvasActive,
  });
  useHotkey(APP_HOTKEYS['help.shortcuts'], () => editorApi.openShortcuts?.(), {
    enabled: canvasActive,
    conflictBehavior: 'allow',
  });

  useHotkeys(
    [
      { hotkey: 'ArrowUp', callback: () => nudgeStep(0, -NUDGE_STEP) },
      { hotkey: 'ArrowDown', callback: () => nudgeStep(0, NUDGE_STEP) },
      { hotkey: 'ArrowLeft', callback: () => nudgeStep(-NUDGE_STEP, 0) },
      { hotkey: 'ArrowRight', callback: () => nudgeStep(NUDGE_STEP, 0) },
      { hotkey: 'Shift+ArrowUp', callback: () => nudgeStep(0, -NUDGE_SHIFT_STEP) },
      { hotkey: 'Shift+ArrowDown', callback: () => nudgeStep(0, NUDGE_SHIFT_STEP) },
      { hotkey: 'Shift+ArrowLeft', callback: () => nudgeStep(-NUDGE_SHIFT_STEP, 0) },
      { hotkey: 'Shift+ArrowRight', callback: () => nudgeStep(NUDGE_SHIFT_STEP, 0) },
    ],
    {
      enabled: canvasActive && selectedNodeIds.length > 0,
      preventDefault: true,
      ignoreInputs: true,
    },
  );

  return editorApi;
}
