'use client';

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { FlowchartDiagramPaletteKind } from '../lib/node-shape';
import { END_NODE_ID } from './builder';
import {
  FLOWCHART_BOUNDARY_HEIGHT,
  FLOWCHART_BOUNDARY_WIDTH,
  FLOWCHART_START_NODE_ID,
} from './flowchart-layout-engine';
import type {
  FlowchartEdge,
  FlowchartNode,
  FlowchartSourceHandle,
} from './interview-flowchart';

export type FlowchartCanvasInteractionMode = 'select' | 'hand';

interface UseFlowchartSelectionAndPaletteOptions {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  setNodes: Dispatch<SetStateAction<FlowchartNode[]>>;
  setEdges: Dispatch<SetStateAction<FlowchartEdge[]>>;
  locked: boolean;
  clearContextMenu: () => void;
  onFocusNode: (nodeId: string) => void;
  onSpawnAtViewportCenter: () => void;
  onSpawnAtPoint: (centerPoint: { x: number; y: number }) => void;
  onMoveBoundaryNode: (boundaryId: string, topLeft: { x: number; y: number }, label: string) => void;
  onBatchDeleteQuestions: (questionIds: readonly string[]) => boolean;
  onBatchDetachEdges: (
    edges: ReadonlyArray<{ sourceId: string; sourceHandle: FlowchartSourceHandle }>,
  ) => void;
}

/**
 * Coordinates Figma/Draw.io-style pointer interaction modes (Select vs Hand), marquee multi-node
 * selection, batch removal, select-all, and clickable/draggable Diagram Palette spawning.
 */
export function useFlowchartSelectionAndPalette({
  nodes,
  edges,
  setNodes,
  setEdges,
  locked,
  clearContextMenu,
  onFocusNode,
  onSpawnAtViewportCenter,
  onSpawnAtPoint,
  onMoveBoundaryNode,
  onBatchDeleteQuestions,
  onBatchDetachEdges,
}: UseFlowchartSelectionAndPaletteOptions) {
  const [interactionMode, setInteractionMode] =
    useState<FlowchartCanvasInteractionMode>('select');
  const pendingSelectedIdsRef = useRef<Set<string> | null>(null);

  const selectedQuestionIds = useMemo(
    () => nodes.filter((n) => n.type === 'question' && n.selected).map((n) => n.id),
    [nodes],
  );
  const selectedNodeIds = useMemo(
    () => nodes.filter((n) => n.selected).map((n) => n.id),
    [nodes],
  );
  const selectedEdgeIds = useMemo(
    () => edges.filter((e) => e.selected).map((e) => e.id),
    [edges],
  );

  const handleBeforeDeleteElements = useCallback(
    async ({
      nodes: targetNodes,
      edges: targetEdges,
    }: {
      nodes: FlowchartNode[];
      edges: FlowchartEdge[];
    }) => {
      if (locked) return false;
      const questionIds = targetNodes
        .filter((n) => n.type === 'question')
        .map((n) => n.id);
      if (questionIds.length > 0) {
        onBatchDeleteQuestions(questionIds);
        return false;
      }

      const detachItems = targetEdges
        .map((edge) => ({
          sourceId: edge.source,
          sourceHandle: edge.data?.sourceHandleKind,
        }))
        .filter(
          (item): item is { sourceId: string; sourceHandle: FlowchartSourceHandle } =>
            Boolean(item.sourceHandle),
        );
      if (detachItems.length > 0) {
        onBatchDetachEdges(detachItems);
      }
      return false;
    },
    [locked, onBatchDeleteQuestions, onBatchDetachEdges],
  );

  const handleDeleteSelectedNodes = useCallback(() => {
    if (selectedQuestionIds.length === 0) return;
    onBatchDeleteQuestions(selectedQuestionIds);
  }, [onBatchDeleteQuestions, selectedQuestionIds]);

  const handleClearSelection = useCallback(() => {
    pendingSelectedIdsRef.current = null;
    setNodes((prev) => prev.map((n) => (n.selected ? { ...n, selected: false } : n)));
    setEdges((prev) => prev.map((e) => (e.selected ? { ...e, selected: false } : e)));
  }, [setEdges, setNodes]);

  const handleSelectAllElements = useCallback(() => {
    pendingSelectedIdsRef.current = null;
    setNodes((prev) => prev.map((n) => (n.selected ? n : { ...n, selected: true })));
    setEdges((prev) => prev.map((e) => (e.selected ? e : { ...e, selected: true })));
  }, [setEdges, setNodes]);

  const selectQuestionIds = useCallback(
    (ids: readonly string[]) => {
      const nextSet = new Set(ids);
      pendingSelectedIdsRef.current = nextSet.size > 0 ? nextSet : null;
      setNodes((prev) =>
        prev.map((n) => ({
          ...n,
          selected: nextSet.has(n.id),
        })),
      );
      setEdges((prev) => prev.map((e) => (e.selected ? { ...e, selected: false } : e)));
    },
    [setEdges, setNodes],
  );

  const handlePaletteAction = useCallback(
    (kind: FlowchartDiagramPaletteKind, dropCenter?: { x: number; y: number }) => {
      clearContextMenu();
      if (kind === 'process_rect') {
        if (dropCenter) {
          onSpawnAtPoint(dropCenter);
          return;
        }
        onSpawnAtViewportCenter();
        return;
      }
      const boundaryId = kind === 'start_flow' ? FLOWCHART_START_NODE_ID : END_NODE_ID;
      const boundaryLabel = kind === 'start_flow' ? 'Start Flow' : 'End Flow';
      if (dropCenter) {
        onMoveBoundaryNode(
          boundaryId,
          {
            x: dropCenter.x - FLOWCHART_BOUNDARY_WIDTH / 2,
            y: dropCenter.y - FLOWCHART_BOUNDARY_HEIGHT / 2,
          },
          boundaryLabel,
        );
        return;
      }
      onFocusNode(boundaryId);
    },
    [clearContextMenu, onFocusNode, onMoveBoundaryNode, onSpawnAtPoint, onSpawnAtViewportCenter],
  );

  return {
    interactionMode,
    setInteractionMode,
    selectedQuestionIds,
    selectedNodeIds,
    selectedEdgeIds,
    pendingSelectedIdsRef,
    handleBeforeDeleteElements,
    handleDeleteSelectedNodes,
    handleClearSelection,
    handleSelectAllElements,
    selectQuestionIds,
    handlePaletteAction,
  };
}
