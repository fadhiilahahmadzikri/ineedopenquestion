'use client';

import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import {
  decorateFlowchartEdges,
  decorateFlowchartNodes,
  mergeFlowchartEdgesState,
  mergeFlowchartNodesState,
} from './flowchart-workspace-decorations';
import type { FlowchartEdge, FlowchartNode } from './interview-flowchart';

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
