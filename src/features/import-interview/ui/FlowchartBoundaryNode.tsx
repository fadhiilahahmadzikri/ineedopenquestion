'use client';

import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CheckCircle2Icon, PauseIcon, PlayIcon } from 'lucide-react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  buildFlowchartNodeHighlightStyle,
  type FlowchartHighlightTone,
} from '../lib/node-color';
import type { FlowchartBoundaryNode } from '../model/interview-flowchart';

export const FlowchartBoundaryNodeCard = memo(function FlowchartBoundaryNodeCard({
  data,
  selected,
}: NodeProps<FlowchartBoundaryNode>) {
  const isStart = data.kind === 'start';
  const isVertical = data.orientation === 'vertical';
  const isConnectTarget = Boolean(data.isConnectTarget);
  const isFlowPlaying = Boolean(data.isFlowPlaying);
  const isFlowPaused = Boolean(data.isFlowPaused);
  const isFlowActive = Boolean(data.isFlowActive);
  const isFlowVisited = Boolean(data.isFlowVisited);
  const isFlowDimmed = Boolean(data.isFlowDimmed);
  const isBranchDimmed = Boolean(data.isBranchDimmed);
  const isBranchHighlighted = Boolean(data.isBranchHighlighted);
  const isDiffHighlighted = Boolean(data.isDiffHighlighted);
  const visuallyDimmed = isFlowDimmed || isBranchDimmed;
  const highlightWidth =
    data.highlightWidth ?? FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX;

  const highlightTone: FlowchartHighlightTone | null = isDiffHighlighted
    ? 'diff'
    : isFlowActive
      ? 'flowActive'
      : isFlowVisited
        ? 'flowVisited'
        : isBranchHighlighted || isConnectTarget
          ? 'branch'
          : selected
            ? 'selection'
            : null;
  const highlightStyle = buildFlowchartNodeHighlightStyle(highlightTone, highlightWidth);

  return (
    <Tooltip>
      <div
        data-shape="pill"
        data-testid={isStart ? 'flowchart-boundary-start' : 'flowchart-boundary-end'}
        className={cn(
          'relative w-[132px] transition-opacity',
          visuallyDimmed && 'pointer-events-none opacity-30 grayscale',
        )}
      >
        {isConnectTarget ? (
          <div className="pointer-events-none absolute -top-6 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-sky-700 px-2 py-0.5 text-[10px] font-medium text-white shadow-sm">
            Lepas di sini
          </div>
        ) : null}

        <TooltipTrigger
          render={
            <div
              data-highlight-width={highlightTone ? highlightWidth : undefined}
              style={highlightStyle}
              className={cn(
                'relative flex h-[44px] w-[132px] items-center gap-2 rounded-full bg-surface-tray px-3 py-2 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] transition-[box-shadow,opacity]',
                isDiffHighlighted && 'oq-diff-flicker-node',
                !highlightTone && (isStart ? 'ring-sky-500/45' : 'ring-indigo-400/40'),
              )}
            />
          }
        >
          {!isStart ? (
            <Handle
              type="target"
              position={isVertical ? Position.Top : Position.Left}
              aria-label="Titik masuk Selesai"
              className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
            />
          ) : null}

          {isStart ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                data.onToggleFlowIt?.();
              }}
              aria-label={
                isFlowPlaying
                  ? 'Jeda simulasi alur (Flow It)'
                  : isFlowPaused
                    ? 'Lanjutkan simulasi alur (Flow It)'
                    : 'Putar simulasi alur (Flow It)'
              }
              title={
                isFlowPlaying
                  ? 'Jeda Flow It'
                  : isFlowPaused
                    ? 'Lanjutkan Flow It'
                    : 'Flow It'
              }
              className={cn(
                'nodrag nopan inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400',
                isFlowPlaying || isFlowPaused
                  ? 'bg-amber-500/22 text-amber-800 hover:bg-amber-500/32 dark:text-amber-300'
                  : 'bg-sky-500/20 text-sky-700 hover:bg-sky-500/32 dark:text-sky-300',
              )}
            >
              {isFlowPlaying ? (
                <PauseIcon className="size-3 fill-current" aria-hidden="true" />
              ) : (
                <PlayIcon className="size-3 fill-current" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span
              className={cn(
                'inline-flex size-5 shrink-0 items-center justify-center rounded-md',
                isFlowActive || isFlowVisited
                  ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              <CheckCircle2Icon className="size-3" aria-hidden="true" />
            </span>
          )}
          <span className="min-w-0 truncate text-xs font-semibold leading-tight text-foreground">
            {data.label}
          </span>

          {isStart ? (
            <Handle
              type="source"
              id="start"
              position={isVertical ? Position.Bottom : Position.Right}
              aria-label="Titik keluar Mulai"
              className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
            />
          ) : null}
        </TooltipTrigger>
      </div>
      <TooltipContent side="top" sideOffset={8}>
        {data.subtitle}
      </TooltipContent>
    </Tooltip>
  );
});
