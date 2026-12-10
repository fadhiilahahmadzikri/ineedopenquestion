'use client';

import { memo, useRef } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  Position,
  ViewportPortal,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import { GripVerticalIcon } from 'lucide-react';
import {
  computeConvergingTargetOffset,
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
} from '../model/interview-flowchart';
import type { ActiveCablePull } from '../model/use-flowchart-edge-interactions';

const EDGE_PULL_THRESHOLD_PX = 5;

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

  const { targetOffsetY, stepOffset } = computeConvergingTargetOffset(
    data?.targetSlotIndex,
    data?.targetSlotCount,
  );
  const effectiveTargetY = targetY + targetOffsetY;

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY: effectiveTargetY,
    targetPosition,
    borderRadius: 16,
    offset: stepOffset,
  });

  const isHovered = Boolean(data?.isHovered);
  const isFlowHighlighted = Boolean(data?.isFlowHighlighted);
  const isBranchChoicePending = Boolean(data?.isBranchChoicePending);
  const isDimmed =
    (Boolean(data?.isDimmed) && !selected && !isHovered && !isFlowHighlighted) ||
    Boolean(data?.isFlowDimmed);
  const highlighted = isHovered || Boolean(selected) || isFlowHighlighted;
  const isDisabled = Boolean(data?.disabled);
  const strokeColor =
    typeof style?.stroke === 'string'
      ? style.stroke
      : data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
  const pillToneClass =
    data?.sourceHandleKind === 'positiveNext'
      ? isBranchChoicePending
        ? 'bg-emerald-500/28 text-emerald-100 ring-2 ring-emerald-400/90 shadow-[0_0_16px_rgba(16,185,129,0.35)] hover:bg-emerald-500/38'
        : 'bg-emerald-500/20 text-emerald-200'
      : data?.sourceHandleKind === 'negativeNext'
        ? isBranchChoicePending
          ? 'bg-amber-500/28 text-amber-100 ring-2 ring-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.35)] hover:bg-amber-500/38'
          : 'bg-amber-500/20 text-amber-200'
        : 'bg-slate-400/18 text-slate-200';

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

  const pullGripX = targetX - 24;
  const pullGripY = effectiveTargetY;

  return (
    <g
      data-testid={`flowchart-edge-${id}`}
      style={{
        opacity: isDimmed ? 0.36 : 1,
        transition: 'opacity 140ms ease',
      }}
    >
      {highlighted ? (
        <path
          d={edgePath}
          fill="none"
          stroke={strokeColor}
          strokeOpacity={0.28}
          strokeWidth={9}
          strokeLinecap="round"
          pointerEvents="none"
        />
      ) : null}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={interactionWidth}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: highlighted ? 3 : 2,
          ...(isDisabled
            ? { strokeDasharray: '4 4' }
            : animated
              ? {
                  strokeDasharray: '6 5',
                  animation: 'oqEdgeDashDraw 0.65s linear infinite',
                }
              : { strokeDasharray: undefined }),
        }}
      />

      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={interactionWidth}
        className="nopan cursor-grab active:cursor-grabbing"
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
                opacity: isDimmed ? 0.36 : 1,
              }}
              className={`nodrag nopan pointer-events-auto cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${pillToneClass}`}
            >
              {label}
            </button>
          ) : (
            <div
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                opacity: isDimmed ? 0.36 : 1,
              }}
              className={`nodrag nopan pointer-events-none rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillToneClass}`}
            >
              {label}
            </div>
          )
        ) : null}

        {highlighted && data?.onStartTargetPull ? (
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

export function FlowchartLivePullOverlay({ cablePull }: { cablePull: ActiveCablePull | null }) {
  if (!cablePull) return null;

  const [path] = getSmoothStepPath({
    sourceX: cablePull.sourceX,
    sourceY: cablePull.sourceY,
    sourcePosition: Position.Right,
    targetX: cablePull.targetX,
    targetY: cablePull.targetY,
    targetPosition: Position.Left,
    borderRadius: 16,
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
          strokeDasharray="6 5"
          style={{ animation: 'oqEdgeDashDraw 0.65s linear infinite' }}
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
