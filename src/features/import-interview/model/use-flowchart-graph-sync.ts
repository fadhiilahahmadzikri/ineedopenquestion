'use client';

import { useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import type { FlowchartEdgePattern, FlowchartOrientation } from '@/entities/interview';
import type { FlowchartNodeViewMode } from '@/shared/hotkeys';
import type { InterviewBuilderDraft } from './builder';
import { computeBranchPathIsolation, type FlowchartDiffResult } from './flowchart-diff';
import {
  decorateFlowchartEdges,
  decorateFlowchartNodes,
  mergeFlowchartEdgesState,
  mergeFlowchartNodesState,
} from './flowchart-workspace-decorations';
import type { FlowchartEdge, FlowchartNode } from './interview-flowchart';
import type { FlowItState } from './use-flowchart-flow-it';

type NodeDecorationOptions = Parameters<typeof decorateFlowchartNodes>[1];
type EdgeDecorationOptions = Parameters<typeof decorateFlowchartEdges>[1];

/**
 * Synchronizes React Flow node/edge arrays with layout targets and semantic visual
 * decorations while keeping node/edge object references stable during manual drag ticks.
 */
export function useFlowchartGraphSync(params: {
  targetNodes: readonly FlowchartNode[];
  targetEdges: readonly FlowchartEdge[];
  tweenedPositions: Readonly<Record<string, { x: number; y: number }>>;
  pendingSelectedIdsRef: { current: Set<string> | null };
  nodeDecorationOptions: NodeDecorationOptions;
  edgeDecorationOptions: EdgeDecorationOptions;
  setNodes: Dispatch<SetStateAction<FlowchartNode[]>>;
  setEdges: Dispatch<SetStateAction<FlowchartEdge[]>>;
}): void {
  const {
    targetNodes,
    targetEdges,
    tweenedPositions,
    pendingSelectedIdsRef,
    nodeDecorationOptions,
    edgeDecorationOptions,
    setNodes,
    setEdges,
  } = params;

  const latestNodeDecoRef = useRef(nodeDecorationOptions);
  const latestEdgeDecoRef = useRef(edgeDecorationOptions);

  useEffect(() => {
    setNodes((prev) =>
      decorateFlowchartNodes(
        mergeFlowchartNodesState(prev, targetNodes, tweenedPositions, pendingSelectedIdsRef),
        latestNodeDecoRef.current,
      ),
    );
    setEdges((prev) =>
      decorateFlowchartEdges(
        mergeFlowchartEdgesState(prev, targetEdges),
        latestEdgeDecoRef.current,
      ),
    );
  }, [pendingSelectedIdsRef, setEdges, setNodes, targetEdges, targetNodes, tweenedPositions]);

  useEffect(() => {
    latestNodeDecoRef.current = nodeDecorationOptions;
    setNodes((prev) => decorateFlowchartNodes(prev, nodeDecorationOptions));
  }, [nodeDecorationOptions, setNodes]);

  useEffect(() => {
    latestEdgeDecoRef.current = edgeDecorationOptions;
    setEdges((prev) => decorateFlowchartEdges(prev, edgeDecorationOptions));
  }, [edgeDecorationOptions, setEdges]);
}

interface UseFlowchartDecoratedGraphSyncParams {
  nodes: readonly FlowchartNode[];
  edges: readonly FlowchartEdge[];
  targetNodes: readonly FlowchartNode[];
  targetEdges: readonly FlowchartEdge[];
  tweenedPositions: Readonly<Record<string, { x: number; y: number }>>;
  pendingSelectedIdsRef: { current: Set<string> | null };
  displayedDraft: InterviewBuilderDraft;
  branchHoverEdgeId: string | null;
  edgeHoverEdgeId: string | null;
  dropTargetId: string | null;
  connectHoverNodeId: string | null;
  isPlaying: boolean;
  isPaused?: boolean;
  isPreviewing: boolean;
  orientation: FlowchartOrientation;
  nodeViewMode: FlowchartNodeViewMode;
  animatedEdges: boolean;
  edgePattern: FlowchartEdgePattern;
  highlightWidth: number;
  flowItState: FlowItState;
  searchHighlightedNodeIds: ReadonlySet<string> | null;
  sessionEditedNodeIds?: ReadonlySet<string>;
  previewDiff: FlowchartDiffResult | null;
  onEditQuestion: (questionId: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onOpenColorPicker: (questionId: string) => void;
  onToggleFlowIt: () => void;
  onCompleteFlowMedia?: (questionId: string) => void;
  onHoverBranch: (edgeId: string | null) => void;
  onChooseBranch: (questionId: string, polarity: 'positive' | 'negative') => void;
  onStartTargetPull: (edgeId: string, clientX: number, clientY: number) => void;
  setNodes: Dispatch<SetStateAction<FlowchartNode[]>>;
  setEdges: Dispatch<SetStateAction<FlowchartEdge[]>>;
}

/**
 * Resolves active branch/search path isolation and keeps React Flow nodes/edges synchronized
 * with uniform `highlightWidth`, hover/click focus, Flow It playback, and diff markers.
 */
export function useFlowchartDecoratedGraphSync({
  nodes,
  edges,
  targetNodes,
  targetEdges,
  tweenedPositions,
  pendingSelectedIdsRef,
  displayedDraft,
  branchHoverEdgeId,
  edgeHoverEdgeId,
  dropTargetId,
  connectHoverNodeId,
  isPlaying,
  isPaused = false,
  isPreviewing,
  orientation,
  nodeViewMode,
  animatedEdges,
  edgePattern,
  highlightWidth,
  flowItState,
  searchHighlightedNodeIds,
  sessionEditedNodeIds,
  previewDiff,
  onEditQuestion,
  onDeleteQuestion,
  onOpenColorPicker,
  onToggleFlowIt,
  onCompleteFlowMedia,
  onHoverBranch,
  onChooseBranch,
  onStartTargetPull,
  setNodes,
  setEdges,
}: UseFlowchartDecoratedGraphSyncParams): void {
  const singleSelectedEdgeId = useMemo(() => {
    if (nodes.some((n) => n.selected)) return null;
    const selectedEdges = edges.filter((e) => e.selected);
    return selectedEdges.length === 1 ? (selectedEdges[0]?.id ?? null) : null;
  }, [edges, nodes]);

  const isFlowSessionActive = isPlaying || isPaused;
  const activeHoveredEdgeId = branchHoverEdgeId ?? edgeHoverEdgeId ?? singleSelectedEdgeId;
  const branchIsolation = useMemo(() => {
    if (!activeHoveredEdgeId || isFlowSessionActive || isPreviewing) return null;
    const hoveredEdge = edges.find((e) => e.id === activeHoveredEdgeId);
    if (!hoveredEdge) return null;
    return computeBranchPathIsolation(displayedDraft, {
      source: hoveredEdge.source,
      sourceHandle: hoveredEdge.sourceHandle,
      target: hoveredEdge.target,
    });
  }, [activeHoveredEdgeId, displayedDraft, edges, isFlowSessionActive, isPreviewing]);

  const nodeDecorationOptions = useMemo<NodeDecorationOptions>(
    () => ({
      dropTargetId,
      connectHoverNodeId,
      isPlaying,
      isPaused,
      isPreviewing,
      orientation,
      nodeViewMode,
      highlightWidth,
      flowItState,
      isolatedNodeIds: branchIsolation?.activeNodeIds ?? searchHighlightedNodeIds,
      sessionEditedNodeIds,
      previewDiff,
      onEditQuestion,
      onDeleteQuestion,
      onOpenColorPicker,
      onToggleFlowIt,
      onCompleteFlowMedia,
    }),
    [
      branchIsolation?.activeNodeIds,
      connectHoverNodeId,
      dropTargetId,
      flowItState,
      highlightWidth,
      isPaused,
      isPlaying,
      isPreviewing,
      nodeViewMode,
      onCompleteFlowMedia,
      onDeleteQuestion,
      onEditQuestion,
      onOpenColorPicker,
      onToggleFlowIt,
      orientation,
      previewDiff,
      searchHighlightedNodeIds,
      sessionEditedNodeIds,
    ],
  );

  const edgeDecorationOptions = useMemo<EdgeDecorationOptions>(
    () => ({
      animatedEdges,
      edgePattern,
      highlightWidth,
      hoveredEdgeId: activeHoveredEdgeId,
      isPlaying,
      isPaused,
      isPreviewing,
      flowItState,
      isolatedEdgeIds: branchIsolation?.activeEdgeIds ?? null,
      previewDiff,
      onHoverBranch,
      onChooseBranch,
      onStartTargetPull,
    }),
    [
      activeHoveredEdgeId,
      animatedEdges,
      branchIsolation?.activeEdgeIds,
      edgePattern,
      flowItState,
      highlightWidth,
      isPaused,
      isPlaying,
      isPreviewing,
      onChooseBranch,
      onHoverBranch,
      onStartTargetPull,
      previewDiff,
    ],
  );

  useFlowchartGraphSync({
    targetNodes,
    targetEdges,
    tweenedPositions,
    pendingSelectedIdsRef,
    nodeDecorationOptions,
    edgeDecorationOptions,
    setNodes,
    setEdges,
  });
}
