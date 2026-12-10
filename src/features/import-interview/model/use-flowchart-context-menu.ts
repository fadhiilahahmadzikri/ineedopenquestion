'use client';

import {
  useCallback,
  useState,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from 'react';
import { resolveSwapPopoverPosition } from './flowchart-workspace-decorations';
import {
  type FlowchartEdge,
  type FlowchartNode,
  type FlowchartSourceHandle,
} from './interview-flowchart';

export type FlowchartCanvasContextMenuState =
  | {
      kind: 'edge';
      edgeId: string;
      sourceId: string;
      sourceHandle: FlowchartSourceHandle;
      labelSummary: string;
      x: number;
      y: number;
    }
  | {
      kind: 'question';
      questionId: string;
      orderNumber: number;
      hasOutgoing: boolean;
      isStart: boolean;
      canDelete: boolean;
      x: number;
      y: number;
    }
  | {
      kind: 'start';
      hasOutgoing: boolean;
      x: number;
      y: number;
    }
  | {
      kind: 'selection';
      questionIds: string[];
      orderNumbers: number[];
      canDelete: boolean;
      x: number;
      y: number;
    }
  | {
      kind: 'pane';
      flowPosition: { x: number; y: number };
      x: number;
      y: number;
    };

/**
 * Manages right-click pointer context menu state for canvas arrows, question cards,
 * multi-node selection boxes, Mulai boundary pill, and empty studio canvas pane.
 */
export function useFlowchartContextMenu(params: {
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  activeStartId?: string;
  selectedQuestionIds?: readonly string[];
  questionOrderById?: ReadonlyMap<string, number>;
  totalQuestionCount?: number;
  disabled: boolean;
  onBeforeOpen: () => void;
  screenToFlowPosition?: (clientPos: { x: number; y: number }) => { x: number; y: number };
}) {
  const {
    canvasWrapperRef,
    activeStartId,
    selectedQuestionIds = [],
    questionOrderById,
    totalQuestionCount = 0,
    disabled,
    onBeforeOpen,
    screenToFlowPosition,
  } = params;
  const [contextMenu, setContextMenu] = useState<FlowchartCanvasContextMenuState | null>(null);

  const clearContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  const handleEdgeContextMenu = useCallback(
    (event: ReactMouseEvent, edge: FlowchartEdge) => {
      if (disabled) return;
      event.preventDefault();
      onBeforeOpen();
      const coords = resolveSwapPopoverPosition(
        event.nativeEvent,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      const sourceHandle = edge.data?.sourceHandleKind ?? 'next';
      const labelText = typeof edge.label === 'string' && edge.label ? ` (${edge.label})` : '';
      const labelSummary =
        edge.source === '__start__'
          ? 'Mulai -> Pertanyaan awal'
          : `${edge.source}${labelText} -> ${edge.target}`;
      setContextMenu({
        kind: 'edge',
        edgeId: edge.id,
        sourceId: edge.source,
        sourceHandle,
        labelSummary,
        ...coords,
      });
    },
    [canvasWrapperRef, disabled, onBeforeOpen],
  );

  const buildSelectionMenuState = useCallback(
    (
      rawIds: readonly string[],
      event: MouseEvent,
      totalCount: number,
    ): FlowchartCanvasContextMenuState | null => {
      const uniqueIds = Array.from(new Set(rawIds));
      if (uniqueIds.length < 2) return null;
      const coords = resolveSwapPopoverPosition(
        event,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      const orderNumbers = uniqueIds.map((id) => questionOrderById?.get(id) ?? 0).filter((n) => n > 0);
      return {
        kind: 'selection',
        questionIds: uniqueIds,
        orderNumbers: orderNumbers.length === uniqueIds.length ? orderNumbers : uniqueIds.map((_, i) => i + 1),
        canDelete: totalCount - uniqueIds.length >= 1,
        ...coords,
      };
    },
    [canvasWrapperRef, questionOrderById],
  );

  const handleNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: FlowchartNode) => {
      if (disabled) return;
      event.preventDefault();
      onBeforeOpen();
      if (
        node.type === 'question' &&
        selectedQuestionIds.length >= 2 &&
        selectedQuestionIds.includes(node.id)
      ) {
        const selectionState = buildSelectionMenuState(
          selectedQuestionIds,
          event.nativeEvent,
          node.data.totalQuestions ?? totalQuestionCount,
        );
        if (selectionState) {
          setContextMenu(selectionState);
          return;
        }
      }
      const coords = resolveSwapPopoverPosition(
        event.nativeEvent,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      if (node.type === 'boundary') {
        if (node.data.kind === 'start') {
          setContextMenu({
            kind: 'start',
            hasOutgoing: Boolean(activeStartId),
            ...coords,
          });
        }
        return;
      }
      const q = node.data.question;
      const hasOutgoing =
        q.type === 'open'
          ? Boolean(q.next.trim())
          : Boolean(q.positiveNext.trim() || q.negativeNext.trim());
      setContextMenu({
        kind: 'question',
        questionId: q.id,
        orderNumber: node.data.orderNumber,
        hasOutgoing,
        isStart:
          activeStartId === q.id || (!activeStartId && node.data.orderNumber === 1),
        canDelete: (node.data.totalQuestions ?? 1) > 1,
        ...coords,
      });
    },
    [
      activeStartId,
      buildSelectionMenuState,
      canvasWrapperRef,
      disabled,
      onBeforeOpen,
      selectedQuestionIds,
      totalQuestionCount,
    ],
  );

  const handleSelectionContextMenu = useCallback(
    (event: ReactMouseEvent, selectedNodes: FlowchartNode[]) => {
      if (disabled) return;
      event.preventDefault();
      onBeforeOpen();
      const targetQuestionIds = selectedNodes
        .filter((item) => item.type === 'question')
        .map((item) => item.id);
      const effectiveIds =
        targetQuestionIds.length >= 2 ? targetQuestionIds : selectedQuestionIds;
      const nextState = buildSelectionMenuState(
        effectiveIds,
        event.nativeEvent,
        totalQuestionCount,
      );
      if (nextState) {
        setContextMenu(nextState);
      }
    },
    [buildSelectionMenuState, disabled, onBeforeOpen, selectedQuestionIds, totalQuestionCount],
  );

  const handlePaneContextMenu = useCallback(
    (event: MouseEvent | ReactMouseEvent) => {
      if (disabled) return;
      event.preventDefault();
      onBeforeOpen();
      const coords = resolveSwapPopoverPosition(
        'nativeEvent' in event ? event.nativeEvent : event,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      const flowPosition =
        typeof screenToFlowPosition === 'function'
          ? screenToFlowPosition({ x: event.clientX, y: event.clientY })
          : { x: 160, y: 140 };
      setContextMenu({
        kind: 'pane',
        flowPosition,
        ...coords,
      });
    },
    [canvasWrapperRef, disabled, onBeforeOpen, screenToFlowPosition],
  );

  return {
    contextMenu,
    clearContextMenu,
    handleEdgeContextMenu,
    handleNodeContextMenu,
    handleSelectionContextMenu,
    handlePaneContextMenu,
  };
}
