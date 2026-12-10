'use client';

import { memo, useRef } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  ViewportPortal,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type EdgeProps,
} from '@xyflow/react';
import { GripVerticalIcon } from 'lucide-react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import { cn } from '@/shared/lib/utils';
import { resolveEdgePillColors } from '../lib/node-color';
import {
  computeConvergingTargetOffset,
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
} from '../model/interview-flowchart';
import type { ActiveCablePull } from '../model/use-flowchart-edge-interactions';

const EDGE_PULL_THRESHOLD_PX = 5;

function buildEdgePathByStyle(params: {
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

export const FlowchartQuestionEdge = memo(function FlowchartQuestionEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  style,
  markerEnd,
  selected,
  animated,
  interactionWidth = 28,
  data,
}: EdgeProps<FlowchartEdge>) {
  const dragListenCleanupRef = useRef<(() => void) | null>(null);

  const orientation: FlowchartOrientation = data?.orientation ?? 'horizontal';
  const arrowStyle: FlowchartArrowStyle = data?.arrowStyle ?? 'orthogonal';
  const edgePattern: FlowchartEdgePattern = data?.edgePattern ?? 'dashed';
  const { targetOffsetX, targetOffsetY, stepOffset } = computeConvergingTargetOffset(
    data?.targetSlotIndex,
    data?.targetSlotCount,
    orientation,
  );
  const effectiveTargetX = targetX + targetOffsetX;
  const effectiveTargetY = targetY + targetOffsetY;

  const [edgePath, labelX, labelY] = buildEdgePathByStyle({
    arrowStyle,
    sourceX,
    sourceY,
    sourcePosition,
    targetX: effectiveTargetX,
    targetY: effectiveTargetY,
    targetPosition,
    stepOffset,
  });

  const isHovered = Boolean(data?.isHovered);
  const isFlowHighlighted = Boolean(data?.isFlowHighlighted);
  const isBranchHighlighted = Boolean(data?.isBranchHighlighted);
  const isBranchChoicePending = Boolean(data?.isBranchChoicePending);
  const isFlickerActive = Boolean(data?.flickerActive);
  const isFlickerDimmed = Boolean(data?.flickerDimmed);
  const isDiffHighlighted = Boolean(data?.isDiffHighlighted);
  const isDimmed =
    (Boolean(data?.isDimmed) && !selected && !isHovered && !isFlowHighlighted && !isBranchHighlighted) ||
    Boolean(data?.isFlowDimmed);
  const highlighted =
    isHovered || Boolean(selected) || isFlowHighlighted || isBranchHighlighted || isFlickerActive || isDiffHighlighted;
  const isDisabled = Boolean(data?.disabled);
  const animateRail = Boolean(data?.animateEdges ?? animated) && !isDiffHighlighted;
  const useDashedPath = isDisabled || edgePattern === 'dashed';
  const basePathClassName = useDashedPath
    ? animateRail
      ? 'oq-edge-dash-animate'
      : 'oq-edge-pattern-dashed'
    : 'oq-edge-pattern-solid';
  const showSolidBeam = animateRail && !useDashedPath;
  const strokeColor =
    typeof style?.stroke === 'string'
      ? style.stroke
      : data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
  const pillColors = resolveEdgePillColors(strokeColor);
  const pillOpacity = isFlickerDimmed ? 0.28 : isDimmed ? 0.36 : 1;
  const pillStyle = {
    backgroundColor: pillColors.pillFill,
    color: pillColors.pillText,
    ...(isFlickerActive || isBranchChoicePending
      ? {
          boxShadow: `0 0 0 ${isFlickerActive ? '2.5px' : '2px'} ${pillColors.ringColor}, 0 0 ${isFlickerActive ? '22px' : '16px'} ${pillColors.glowRgba}`,
        }
      : {}),
  };

  const beginThresholdPull = (startX: number, startY: number) => {
    if (!data?.onStartTargetPull) return;
    dragListenCleanupRef.current?.();

    const handleMove = (ev: MouseEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < EDGE_PULL_THRESHOLD_PX) {
        return;
      }
      cleanup();
      data.onStartTargetPull?.(id, ev.clientX, ev.clientY);
    };

    const cleanup = () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', cleanup);
      dragListenCleanupRef.current = null;
    };

    dragListenCleanupRef.current = cleanup;
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', cleanup);
  };

  const pullGripX = orientation === 'vertical' ? effectiveTargetX : effectiveTargetX - 24;
  const pullGripY = orientation === 'vertical' ? effectiveTargetY - 24 : effectiveTargetY;

  return (
    <g
      data-testid={`flowchart-edge-${id}`}
      style={{
        opacity: isFlickerDimmed ? 0.25 : isDimmed ? 0.24 : 1,
        filter: isFlickerDimmed || isDimmed ? 'grayscale(0.7)' : undefined,
        transition: 'opacity 160ms ease, filter 160ms ease',
      }}
    >
      {highlighted ? (
        <path
          d={edgePath}
          fill="none"
          stroke={isDiffHighlighted ? '#fbbf24' : strokeColor}
          strokeOpacity={isFlickerActive ? 0.48 : 0.28}
          strokeWidth={isFlickerActive ? 11 : 9}
          strokeLinecap="round"
          pointerEvents="none"
          className={isDiffHighlighted ? 'oq-diff-flicker-edge' : 'oq-edge-halo'}
        />
      ) : null}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={interactionWidth}
        className={basePathClassName}
        style={{
          ...style,
          stroke: isDiffHighlighted ? '#fbbf24' : strokeColor,
          strokeWidth: highlighted ? 3 : 2,
          strokeDasharray: undefined,
        }}
      />

      {showSolidBeam ? (
        <>
          <path
            d={edgePath}
            pathLength={100}
            fill="none"
            stroke={strokeColor}
            strokeOpacity={0.55}
            strokeWidth={highlighted ? 6.5 : 5}
            strokeLinecap="round"
            pointerEvents="none"
            className="oq-edge-beam-glow"
          />
          <path
            d={edgePath}
            pathLength={100}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.92}
            strokeWidth={highlighted ? 2.8 : 2}
            strokeLinecap="round"
            pointerEvents="none"
            className="oq-edge-beam-core"
          />
        </>
      ) : null}

      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={interactionWidth}
        className={cn('react-flow__edge-interaction nopan cursor-grab active:cursor-grabbing')}
        onMouseEnter={() => data?.onHoverBranch?.(id)}
        onMouseLeave={() => data?.onHoverBranch?.(null)}
        onMouseDown={(e) => {
          if (e.button !== 0 || !data?.onStartTargetPull) return;
          beginThresholdPull(e.clientX, e.clientY);
        }}
      />

      <EdgeLabelRenderer>
        {label ? (
          isBranchChoicePending && data?.onChooseBranch ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                data.onChooseBranch?.();
              }}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                opacity: pillOpacity,
                filter: isFlickerDimmed ? 'grayscale(0.85)' : undefined,
                ...pillStyle,
              }}
              className="nodrag nopan pointer-events-auto cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {label}
            </button>
          ) : (
            <div
              onMouseEnter={() => data?.onHoverBranch?.(id)}
              onMouseLeave={() => data?.onHoverBranch?.(null)}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                opacity: pillOpacity,
                ...pillStyle,
              }}
              className="nodrag nopan pointer-events-auto cursor-default rounded-full px-2 py-0.5 text-[11px] font-semibold transition-opacity"
            >
              {label}
            </div>
          )
        ) : null}

        {highlighted && !isDiffHighlighted && data?.onStartTargetPull ? (
          <button
            type="button"
            aria-label="Tarik ujung jalur ke target lain"
            title="Seret untuk memindahkan tujuan jalur ini"
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${pullGripX}px, ${pullGripY}px)`,
              borderColor: strokeColor,
            }}
            onMouseDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              e.preventDefault();
              data.onStartTargetPull?.(id, e.clientX, e.clientY);
            }}
            className="nodrag nopan pointer-events-auto flex size-5 cursor-grab items-center justify-center rounded-full border-2 bg-[#0b1120] text-slate-100 shadow-md transition-transform hover:scale-110 active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-3" aria-hidden="true" />
          </button>
        ) : null}
      </EdgeLabelRenderer>
    </g>
  );
});

export function FlowchartLivePullOverlay({
  cablePull,
  arrowStyle = 'orthogonal',
}: {
  cablePull: ActiveCablePull | null;
  arrowStyle?: FlowchartArrowStyle;
}) {
  if (!cablePull) return null;

  const isVertical = cablePull.orientation === 'vertical';
  const [path] = buildEdgePathByStyle({
    arrowStyle,
    sourceX: cablePull.sourceX,
    sourceY: cablePull.sourceY,
    sourcePosition: isVertical ? Position.Bottom : Position.Right,
    targetX: cablePull.targetX,
    targetY: cablePull.targetY,
    targetPosition: isVertical ? Position.Top : Position.Left,
    stepOffset: 20,
  });

  return (
    <ViewportPortal>
      <svg
        className="pointer-events-none absolute top-0 left-0 overflow-visible"
        width={1}
        height={1}
        aria-hidden="true"
      >
        <path
          d={path}
          fill="none"
          stroke={cablePull.strokeColor}
          strokeOpacity={0.28}
          strokeWidth={10}
          strokeLinecap="round"
        />
        <path
          d={path}
          fill="none"
          stroke={cablePull.strokeColor}
          strokeWidth={3}
          className="oq-edge-live-pull"
        />
        <circle
          cx={cablePull.targetX}
          cy={cablePull.targetY}
          r={cablePull.snappedNodeId ? 6 : 4.5}
          fill={cablePull.strokeColor}
          stroke="#070a12"
          strokeWidth={2}
        />
      </svg>
    </ViewportPortal>
  );
}

export const FLOWCHART_EDGE_TYPES = {
  flowchart: FlowchartQuestionEdge,
} as const;
