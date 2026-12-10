'use client';

import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { OnNodeDrag } from '@xyflow/react';
import { toast } from 'sonner';
import type { FlowchartNodePositions } from '@/entities/interview';
import {
  resolveSwapPopoverPosition,
  type SwapMenuState,
} from './flowchart-workspace-decorations';
import type { FlowchartNode } from './interview-flowchart';
import { findOverlappingQuestionNode, swapQuestionsOrder } from './interview-flowchart-mutations';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';

interface UseFlowchartDragSwapOptions {
  nodes: FlowchartNode[];
  setNodes: Dispatch<SetStateAction<FlowchartNode[]>>;
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  commitSnapshot: (
    updater: (prev: FlowchartWorkspaceSnapshot) => FlowchartWorkspaceSnapshot,
    meta?: FlowchartHistoryActionMeta,
  ) => void;
  onBeforeProgrammaticMove?: () => void;
}

/**
 * Coordinates node drag-and-lock positioning (committed into Undo/Redo snapshots),
 * overlapping question order swap confirmation, and Escape dismissal.
 */
export function useFlowchartDragSwap({
  nodes,
  setNodes,
  canvasWrapperRef,
  commitSnapshot,
  onBeforeProgrammaticMove,
}: UseFlowchartDragSwapOptions) {
  const dragOriginRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const [isDraggingNode, setIsDraggingNode] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [swapMenu, setSwapMenu] = useState<SwapMenuState | null>(null);

  const clearSwapMenu = useCallback(() => {
    setSwapMenu(null);
  }, []);

  const resetDragMenuState = useCallback(() => {
    setDropTargetId(null);
    setSwapMenu(null);
  }, []);

  const handleNodeDragStart: OnNodeDrag<FlowchartNode> = useCallback(
    (_event, node, nodesList) => {
      setIsDraggingNode(true);
      setSwapMenu(null);
      const draggedGroup = nodesList && nodesList.length > 0 ? nodesList : [node];
      for (const item of draggedGroup) {
        dragOriginRef.current.set(item.id, { ...item.position });
      }
    },
    [],
  );

  const handleNodeDrag: OnNodeDrag<FlowchartNode> = useCallback(
    (_event, draggedNode, nodesList) => {
      if (draggedNode.type !== 'question' || (nodesList && nodesList.length > 1)) {
        setDropTargetId(null);
        return;
      }
      const candidate = findOverlappingQuestionNode(draggedNode, nodes);
      setDropTargetId((prev) => (prev === (candidate?.id ?? null) ? prev : candidate?.id ?? null));
    },
    [nodes],
  );

  const handleNodeDragStop: OnNodeDrag<FlowchartNode> = useCallback(
    (event, draggedNode, nodesList) => {
      setIsDraggingNode(false);
      setDropTargetId(null);

      const movedGroup = nodesList && nodesList.length > 1 ? nodesList : [draggedNode];
      if (movedGroup.length > 1) {
        const movedEntries = movedGroup
          .map((item) => {
            const origin = dragOriginRef.current.get(item.id);
            const movedDist = origin
              ? Math.hypot(item.position.x - origin.x, item.position.y - origin.y)
              : Infinity;
            return {
              id: item.id,
              moved: movedDist >= 1,
              pos: {
                x: Math.round(item.position.x * 100) / 100,
                y: Math.round(item.position.y * 100) / 100,
              },
            };
          })
          .filter((entry) => entry.moved);

        if (movedEntries.length === 0) return;

        commitSnapshot(
          (curr) => {
            const nextPositions: FlowchartNodePositions = { ...curr.positions };
            for (const entry of movedEntries) {
              nextPositions[entry.id] = entry.pos;
            }
            return {
              ...curr,
              positions: nextPositions,
            };
          },
          { actionLabel: `Geser ${movedEntries.length} node terpilih`, kind: 'move' },
        );
        return;
      }

      const candidate =
        draggedNode.type === 'question' ? findOverlappingQuestionNode(draggedNode, nodes) : null;

      if (!candidate || draggedNode.type !== 'question') {
        const origin = dragOriginRef.current.get(draggedNode.id);
        const movedDist = origin
          ? Math.hypot(draggedNode.position.x - origin.x, draggedNode.position.y - origin.y)
          : Infinity;
        if (movedDist < 1) return;

        const nextPos = {
          x: Math.round(draggedNode.position.x * 100) / 100,
          y: Math.round(draggedNode.position.y * 100) / 100,
        };
        const label =
          draggedNode.type === 'question'
            ? `Geser posisi Pertanyaan #${draggedNode.data.orderNumber}`
            : `Geser posisi ${draggedNode.data.label}`;

        commitSnapshot(
          (curr) => {
            const nextPositions: FlowchartNodePositions = {
              ...curr.positions,
              [draggedNode.id]: nextPos,
            };
            return {
              ...curr,
              positions: nextPositions,
            };
          },
          { actionLabel: label, kind: 'move' },
        );
        return;
      }

      const origin = dragOriginRef.current.get(draggedNode.id);
      if (origin) {
        setNodes((prev) =>
          prev.map((n) => (n.id === draggedNode.id ? { ...n, position: origin } : n)),
        );
      }

      const coords = resolveSwapPopoverPosition(
        event as MouseEvent | TouchEvent,
        canvasWrapperRef.current?.getBoundingClientRect(),
      );
      setSwapMenu({
        sourceId: draggedNode.id,
        sourceOrder: draggedNode.data.orderNumber,
        targetId: candidate.id,
        targetOrder: candidate.data.orderNumber,
        ...coords,
      });
    },
    [canvasWrapperRef, commitSnapshot, nodes, setNodes],
  );

  const confirmSwapOrder = useCallback(() => {
    if (!swapMenu) return;
    const { sourceId, targetId, sourceOrder, targetOrder } = swapMenu;
    onBeforeProgrammaticMove?.();
    commitSnapshot(
      (curr) => ({
        ...curr,
        positions: {},
        draft: {
          ...curr.draft,
          questions: swapQuestionsOrder(curr.draft.questions, sourceId, targetId),
        },
      }),
      {
        actionLabel: `Tukar urutan #${sourceOrder} & #${targetOrder}`,
        kind: 'question',
      },
    );
    setSwapMenu(null);
    toast.success(`Urutan pertanyaan #${sourceOrder} dan #${targetOrder} ditukar.`);
  }, [commitSnapshot, onBeforeProgrammaticMove, swapMenu]);

  return {
    isDraggingNode,
    dropTargetId,
    swapMenu,
    clearSwapMenu,
    resetDragMenuState,
    handleNodeDragStart,
    handleNodeDrag,
    handleNodeDragStop,
    confirmSwapOrder,
  };
}
