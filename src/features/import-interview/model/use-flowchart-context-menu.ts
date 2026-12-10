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
    };

/**
 * Manages right-click pointer context menu state for canvas arrows, question cards,
 * and the Mulai boundary pill inside Mode Flowchart.
 */
export function useFlowchartContextMenu(params: {
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  activeStartId?: string;
  disabled: boolean;
  onBeforeOpen: () => void;
}) {
  const { canvasWrapperRef, activeStartId, disabled, onBeforeOpen } = params;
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

  const handleNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: FlowchartNode) => {
      if (disabled) return;
      event.preventDefault();
      onBeforeOpen();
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
    [activeStartId, canvasWrapperRef, disabled, onBeforeOpen],
  );

  return {
    contextMenu,
    clearContextMenu,
    handleEdgeContextMenu,
    handleNodeContextMenu,
  };
}
