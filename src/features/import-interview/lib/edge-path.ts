import {
  Position,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from '@xyflow/react';
import type { FlowchartArrowStyle, FlowchartOrientation } from '@/entities/interview';
import {
  computeConvergingTargetOffset,
  type FlowchartEdge,
  type FlowchartNode,
} from '../model/interview-flowchart';
import {
  getFlowchartNodeDimensions,
  resolveFlowchartEdgeSourcePoint,
} from '../model/interview-flowchart-mutations';

/**
 * Shared edge geometry builder used by the React Flow canvas, SVG/PNG exporter,
 * and high-fidelity SVG arrow overlay inside the overview map.
 */
export function buildFlowchartEdgePath(params: {
  arrowStyle: FlowchartArrowStyle;
  sourceX: number;
  sourceY: number;
  sourcePosition: Position;
  targetX: number;
  targetY: number;
  targetPosition: Position;
  stepOffset: number;
}): [string, number, number] {
  if (params.arrowStyle === 'curved') {
    const [path, lx, ly] = getBezierPath({
      sourceX: params.sourceX,
      sourceY: params.sourceY,
      sourcePosition: params.sourcePosition,
      targetX: params.targetX,
      targetY: params.targetY,
      targetPosition: params.targetPosition,
    });
    return [path, lx, ly];
  }
  if (params.arrowStyle === 'straight') {
    const [path, lx, ly] = getStraightPath({
      sourceX: params.sourceX,
      sourceY: params.sourceY,
      targetX: params.targetX,
      targetY: params.targetY,
    });
    return [path, lx, ly];
  }
  const [path, lx, ly] = getSmoothStepPath({
    sourceX: params.sourceX,
    sourceY: params.sourceY,
    sourcePosition: params.sourcePosition,
    targetX: params.targetX,
    targetY: params.targetY,
    targetPosition: params.targetPosition,
    borderRadius: 16,
    offset: params.stepOffset,
  });
  return [path, lx, ly];
}

/**
 * Resolves the target handle coordinate of a flowchart node for SVG exports and overview map arrows.
 */
export function resolveFlowchartEdgeTargetPoint(
  targetNode: FlowchartNode,
  orientation: FlowchartOrientation = 'horizontal',
  dimensions: { width: number; height: number } = getFlowchartNodeDimensions(targetNode),
): { x: number; y: number } {
  if (orientation === 'vertical') {
    return {
      x: targetNode.position.x + dimensions.width * 0.5,
      y: targetNode.position.y,
    };
  }
  return {
    x: targetNode.position.x,
    y: targetNode.position.y + dimensions.height * 0.5,
  };
}

/**
 * Computes aligned source/target handle positions and smoothstep converging offset for an edge.
 */
export function resolveFlowchartEdgeEndpoints(
  edge: FlowchartEdge,
  sourceNode: FlowchartNode,
  targetNode: FlowchartNode,
  resolveDimensions: (node: FlowchartNode) => { width: number; height: number } = getFlowchartNodeDimensions,
): {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  sourcePosition: Position;
  targetPosition: Position;
  stepOffset: number;
} {
  const orientation = edge.data?.orientation ?? 'horizontal';
  const sourceDims = resolveDimensions(sourceNode);
  const sizedSource =
    sourceDims.width === sourceNode.width && sourceDims.height === sourceNode.height
      ? sourceNode
      : { ...sourceNode, width: sourceDims.width, height: sourceDims.height };
  const src = resolveFlowchartEdgeSourcePoint(sizedSource, edge.sourceHandle, orientation);
  const tgt = resolveFlowchartEdgeTargetPoint(
    targetNode,
    orientation,
    resolveDimensions(targetNode),
  );
  const { targetOffsetX, targetOffsetY, stepOffset } = computeConvergingTargetOffset(
    edge.data?.targetSlotIndex,
    edge.data?.targetSlotCount,
    orientation,
  );
  return {
    sourceX: src.x,
    sourceY: src.y,
    targetX: tgt.x + targetOffsetX,
    targetY: tgt.y + targetOffsetY,
    sourcePosition: orientation === 'vertical' ? Position.Bottom : Position.Right,
    targetPosition: orientation === 'vertical' ? Position.Top : Position.Left,
    stepOffset,
  };
}
