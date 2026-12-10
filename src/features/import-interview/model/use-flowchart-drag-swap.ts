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
import { findOverlappingQuestionNode } from './interview-flowchart-mutations';
import { swapFlowchartQuestionsUseCase } from './flowchart-workspace-actions';
import type {
  FlowchartHistoryActionMeta,
  FlowchartWorkspaceSnapshot,
} from './flowchart-diff';

interface UseFlowchartDragSwapOptions {
  activeSnapshot: FlowchartWorkspaceSnapshot;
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
 * overlapping & selection-driven question order/topology swap, and Escape dismissal.
 */
export function useFlowchartDragSwap({
  activeSnapshot,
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

  const swapQuestionNodesById = useCallback(
    (firstId: string, secondId: string): boolean => {
      const idxA = activeSnapshot.draft.questions.findIndex((q) => q.id === firstId);
      const idxB = activeSnapshot.draft.questions.findIndex((q) => q.id === secondId);
      if (idxA === -1 || idxB === -1 || idxA === idxB) return false;

      const fallbackPositions: Record<string, { x: number; y: number }> = {};
      for (const n of nodes) {
        if (n.id === firstId || n.id === secondId) {
          fallbackPositions[n.id] = {
            x: Math.round(n.position.x * 100) / 100,
            y: Math.round(n.position.y * 100) / 100,
          };
        }
      }

      const result = swapFlowchartQuestionsUseCase.execute(
        activeSnapshot,
        firstId,
        secondId,
        fallbackPositions,
      );
      if (!result.ok) {
        toast.error(result.reason);
        return false;
      }

      const orderA = idxA + 1;
      const orderB = idxB + 1;
      onBeforeProgrammaticMove?.();
      commitSnapshot(() => result.snapshot, {
        actionLabel: `Tukar urutan #${orderA} & #${orderB}`,
        kind: 'question',
      });
      setSwapMenu(null);
      toast.success(`Pertanyaan #${orderA} dan #${orderB} berhasil ditukar.`);
      return true;
    },
    [activeSnapshot, commitSnapshot, nodes, onBeforeProgrammaticMove],
  );

  const confirmSwapOrder = useCallback(() => {
    if (!swapMenu) return;
    swapQuestionNodesById(swapMenu.sourceId, swapMenu.targetId);
  }, [swapMenu, swapQuestionNodesById]);

  return {
    isDraggingNode,
    dropTargetId,
    swapMenu,
    clearSwapMenu,
    resetDragMenuState,
    handleNodeDragStart,
    handleNodeDrag,
    handleNodeDragStop,
    swapQuestionNodesById,
    confirmSwapOrder,
  };
}
