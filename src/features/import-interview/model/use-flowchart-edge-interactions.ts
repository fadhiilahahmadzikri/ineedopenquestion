'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Connection,
  Edge,
  OnConnectEnd,
  OnConnectStart,
  ReactFlowInstance,
} from '@xyflow/react';
import type { FlowchartOrientation } from '@/entities/interview';
import {
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
  type FlowchartNode,
} from './interview-flowchart';
import {
  findFlowchartNodeAtPoint,
  getFlowchartNodeDimensions,
  resolveFlowchartEdgeSourcePoint,
} from './interview-flowchart-mutations';

export interface ActiveCablePull {
  edgeId: string;
  sourceId: string;
  sourceHandle: string | null;
  orientation: FlowchartOrientation;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  strokeColor: string;
  snappedNodeId: string | null;
}

interface NativeConnectionOrigin {
  nodeId: string;
  handleId: string | null;
  handleType: 'source' | 'target';
}

function readClientCoords(event: MouseEvent | TouchEvent): { x: number; y: number } | null {
  if ('changedTouches' in event && event.changedTouches[0]) {
    return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
  }
  if ('touches' in event && event.touches[0]) {
    return { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }
  if ('clientX' in event) {
    return { x: event.clientX, y: event.clientY };
  }
  return null;
}

/**
 * Coordinates forgiving node-body connection drops, edge hover elevation, and direct edge-pull
 * reconnections so overlapping converging edges never hijack each other.
 */
export function useFlowchartEdgeInteractions(params: {
  reactFlow: ReactFlowInstance<FlowchartNode, FlowchartEdge>;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  orientation: FlowchartOrientation;
  onConnectionAttempt: (connection: Connection) => void;
}) {
  const { reactFlow, nodes, edges, orientation, onConnectionAttempt } = params;

  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [connectHoverNodeId, setConnectHoverNodeId] = useState<string | null>(null);
  const [cablePull, setCablePull] = useState<ActiveCablePull | null>(null);

  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const attemptRef = useRef(onConnectionAttempt);
  const nativeOriginRef = useRef<NativeConnectionOrigin | null>(null);
  const nativeHandledRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  useEffect(() => {
    attemptRef.current = onConnectionAttempt;
  }, [onConnectionAttempt]);

  useEffect(() => () => cleanupRef.current?.(), []);

  const markNativeHandled = useCallback(() => {
    nativeHandledRef.current = true;
  }, []);

  const resolveHoveredTargetAtClient = useCallback(
    (clientX: number, clientY: number, excludeNodeId?: string | null) => {
      const flowPt = reactFlow.screenToFlowPosition({ x: clientX, y: clientY });
      const hit = findFlowchartNodeAtPoint(flowPt, nodesRef.current, excludeNodeId);
      return { flowPt, hit };
    },
    [reactFlow],
  );

  const handleConnectStart: OnConnectStart = useCallback(
    (_event, startParams) => {
      if (!startParams.nodeId || !startParams.handleType) return;
      nativeHandledRef.current = false;
      const origin: NativeConnectionOrigin = {
        nodeId: startParams.nodeId,
        handleId: startParams.handleId,
        handleType: startParams.handleType,
      };
      nativeOriginRef.current = origin;

      cleanupRef.current?.();
      const handleMove = (ev: MouseEvent | TouchEvent) => {
        const coords = readClientCoords(ev);
        if (!coords) return;
        const { hit } = resolveHoveredTargetAtClient(coords.x, coords.y, origin.nodeId);
        const nextId = hit?.id ?? null;
        setConnectHoverNodeId((prev) => (prev === nextId ? prev : nextId));
      };
      const cleanup = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('touchmove', handleMove);
        cleanupRef.current = null;
      };
      cleanupRef.current = cleanup;
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('touchmove', handleMove, { passive: true });
    },
    [resolveHoveredTargetAtClient],
  );

  const handleConnectEnd: OnConnectEnd = useCallback(
    (event, connectionState) => {
      cleanupRef.current?.();
      setConnectHoverNodeId(null);
      const origin = nativeOriginRef.current;
      nativeOriginRef.current = null;

      if (nativeHandledRef.current || connectionState?.isValid || !origin) {
        return;
      }

      const coords = readClientCoords(event);
      if (!coords) return;
      const { hit } = resolveHoveredTargetAtClient(coords.x, coords.y, origin.nodeId);
      if (!hit) return;

      if (origin.handleType === 'target') {
        attemptRef.current({
          source: hit.id,
          sourceHandle: null,
          target: origin.nodeId,
          targetHandle: origin.handleId ?? null,
        });
        return;
      }

      attemptRef.current({
        source: origin.nodeId,
        sourceHandle: origin.handleId ?? null,
        target: hit.id,
        targetHandle: null,
      });
    },
    [resolveHoveredTargetAtClient],
  );

  const startEdgeTargetPull = useCallback(
    (edgeId: string, clientX: number, clientY: number) => {
      const edge = edgesRef.current.find((item) => item.id === edgeId);
      if (!edge) return;
      const sourceNode = nodesRef.current.find((n) => n.id === edge.source);
      if (!sourceNode) return;

      const sourcePt = resolveFlowchartEdgeSourcePoint(sourceNode, edge.sourceHandle, orientation);
      const strokeColor = edge.data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
      cleanupRef.current?.();

      const updatePull = (x: number, y: number): FlowchartNode | null => {
        const { flowPt, hit } = resolveHoveredTargetAtClient(x, y, edge.source);
        const snapDims = hit ? getFlowchartNodeDimensions(hit) : null;
        const targetX = hit
          ? orientation === 'vertical' && snapDims
            ? hit.position.x + snapDims.width / 2
            : hit.position.x
          : flowPt.x;
        const targetY =
          hit && snapDims
            ? orientation === 'vertical'
              ? hit.position.y
              : hit.position.y + snapDims.height / 2
            : flowPt.y;
        const nextHoverId = hit?.id ?? null;

        setConnectHoverNodeId((prev) => (prev === nextHoverId ? prev : nextHoverId));
        setCablePull({
          edgeId: edge.id,
          sourceId: edge.source,
          sourceHandle: edge.sourceHandle ?? null,
          orientation,
          sourceX: sourcePt.x,
          sourceY: sourcePt.y,
          targetX,
          targetY,
          strokeColor,
          snappedNodeId: nextHoverId,
        });
        return hit;
      };

      updatePull(clientX, clientY);

      const handleMove = (ev: MouseEvent) => {
        updatePull(ev.clientX, ev.clientY);
      };
      const handleUp = (ev: MouseEvent) => {
        cleanup();
        setCablePull(null);
        setConnectHoverNodeId(null);
        const { hit } = resolveHoveredTargetAtClient(ev.clientX, ev.clientY, edge.source);
        if (!hit) return;
        attemptRef.current({
          source: edge.source,
          sourceHandle: edge.sourceHandle ?? null,
          target: hit.id,
          targetHandle: null,
        });
      };

      const cleanup = () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
        cleanupRef.current = null;
      };
      cleanupRef.current = cleanup;
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [orientation, resolveHoveredTargetAtClient],
  );

  const handleEdgeMouseEnter = useCallback((_event: React.MouseEvent, edge: Edge) => {
    setHoveredEdgeId((prev) => (prev === edge.id ? prev : edge.id));
  }, []);

  const handleEdgeMouseLeave = useCallback((_event: React.MouseEvent, edge: Edge) => {
    setHoveredEdgeId((prev) => (prev === edge.id ? null : prev));
  }, []);

  return {
    hoveredEdgeId,
    connectHoverNodeId,
    cablePull,
    markNativeHandled,
    handleConnectStart,
    handleConnectEnd,
    handleEdgeMouseEnter,
    handleEdgeMouseLeave,
    startEdgeTargetPull,
  };
}
