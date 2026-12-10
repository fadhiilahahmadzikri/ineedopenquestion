'use client';

import { memo, useRef } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  ViewportPortal,
  type EdgeProps,
} from '@xyflow/react';
import { GripVerticalIcon } from 'lucide-react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { buildFlowchartEdgePath } from '../lib/edge-path';
import { resolveEdgePillColors } from '../lib/node-color';
import {
  computeConvergingTargetOffset,
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
} from '../model/interview-flowchart';
import type { ActiveCablePull } from '../model/use-flowchart-edge-interactions';

const EDGE_PULL_THRESHOLD_PX = 5;

export const FlowchartQuestionEdge = memo(function FlowchartQuestionEdge({
  id,
  source,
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

  const [edgePath, labelX, labelY] = buildFlowchartEdgePath({
    arrowStyle,
    sourceX,
    sourceY,
    sourcePosition,
    targetX: effectiveTargetX,
    targetY: effectiveTargetY,
    targetPosition,
    stepOffset,
  });
  const branchPolarity: 'positive' | 'negative' =
    data?.sourceHandleKind === 'negativeNext' ? 'negative' : 'positive';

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
  const edgeStroke =
    typeof style?.stroke === 'string'
      ? style.stroke
      : data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
  const highlightWidth = data?.highlightWidth ?? FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX;
  const roundStroke = (val: number) => Math.round(val * 100) / 100;
  const haloStrokeWidth = roundStroke(2 + highlightWidth * 0.8 + (isFlickerActive ? 1.5 : 0));
  const edgeStrokeWidth = roundStroke(
    highlighted ? Math.min(4.6, 1.8 + highlightWidth * 0.35) : 1.75,
  );
  const beamGlowWidth = roundStroke(2 + highlightWidth * 0.7);
  const beamCoreWidth = roundStroke(1.4 + Math.min(0.9, highlightWidth * 0.12));
  const labelZIndex = highlighted ? 30 : 1;
  const pillColors = resolveEdgePillColors(edgeStroke);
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
          stroke={isDiffHighlighted ? '#fbbf24' : edgeStroke}
          strokeOpacity={isFlickerActive ? 0.55 : 0.36}
          strokeWidth={haloStrokeWidth}
          strokeLinecap="round"
          pointerEvents="none"
          className={isDiffHighlighted ? 'oq-diff-flicker-edge' : 'oq-edge-halo'}
        />
      ) : null}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={0}
        className={basePathClassName}
        style={{
          ...style,
          stroke: isDiffHighlighted ? '#fbbf24' : edgeStroke,
          strokeWidth: edgeStrokeWidth,
          strokeDasharray: undefined,
        }}
      />

      {showSolidBeam ? (
        <>
          <path
            d={edgePath}
            pathLength={100}
            fill="none"
            stroke={edgeStroke}
            strokeOpacity={0.5}
            strokeWidth={beamGlowWidth}
            strokeLinecap="round"
            pointerEvents="none"
            className="oq-edge-beam-glow"
          />
          <path
            d={edgePath}
            pathLength={100}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.9}
            strokeWidth={beamCoreWidth}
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
        className={cn(
          'react-flow__edge-interaction nopan',
          isBranchChoicePending && data?.onChooseBranch
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing',
        )}
        onMouseEnter={() => data?.onHoverBranch?.(id)}
        onMouseLeave={() => data?.onHoverBranch?.(null)}
        onPointerDown={(e) => {
          if (isBranchChoicePending && data?.onChooseBranch && e.button === 0) {
            e.stopPropagation();
          }
        }}
        onMouseDown={(e) => {
          if (isBranchChoicePending && data?.onChooseBranch && e.button === 0) {
            e.stopPropagation();
            return;
          }
          if (e.button !== 0 || !data?.onStartTargetPull) return;
          beginThresholdPull(e.clientX, e.clientY);
        }}
        onClick={(e) => {
          if (!isBranchChoicePending || !data?.onChooseBranch) return;
          e.stopPropagation();
          data.onChooseBranch(source, branchPolarity);
        }}
      />

      <EdgeLabelRenderer>
        {label ? (
          isBranchChoicePending && data?.onChooseBranch ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                data.onChooseBranch?.(source, branchPolarity);
              }}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                zIndex: labelZIndex,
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
                zIndex: labelZIndex,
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
              zIndex: 20,
              borderColor: edgeStroke,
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
  const [path] = buildFlowchartEdgePath({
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
