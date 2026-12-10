'use client';

import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  CheckCircle2Icon,
  PaletteIcon,
  PencilIcon,
  PlayIcon,
  SquareIcon,
  Trash2Icon,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { buildCustomNodeStyleProps } from '../lib/node-color';
import {
  getFlowchartNodeShapeDescriptor,
  resolveEffectiveNodeShape,
} from '../lib/node-shape';
import { useFlowItSpectrum } from '../model/flow-it-spectrum-context';
import type {
  FlowchartBoundaryNode,
  FlowchartQuestionNode,
} from '../model/interview-flowchart';

function NodeCardInlineSpectrum() {
  const levels = useFlowItSpectrum();
  return (
    <div
      data-slot="node-inline-spectrum"
      aria-label="Spektrum audio pertanyaan aktif"
      className="inline-flex h-4 items-center rounded bg-[#0b1220] px-1.5 ring-1 ring-white/10"
    >
      <AudioWaveform variant="compact" colorVariant="white" levels={levels} />
    </div>
  );
}

const FlowchartBoundaryNodeCard = memo(function FlowchartBoundaryNodeCard({
  data,
  selected,
}: NodeProps<FlowchartBoundaryNode>) {
  const isStart = data.kind === 'start';
  const isVertical = data.orientation === 'vertical';
  const isConnectTarget = Boolean(data.isConnectTarget);
  const isFlowPlaying = Boolean(data.isFlowPlaying);
  const isFlowActive = Boolean(data.isFlowActive);
  const isFlowDimmed = Boolean(data.isFlowDimmed);
  const isBranchDimmed = Boolean(data.isBranchDimmed);
  const isDiffHighlighted = Boolean(data.isDiffHighlighted);
  const visuallyDimmed = isFlowDimmed || isBranchDimmed;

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
              className={cn(
                'relative flex h-[44px] w-[132px] items-center gap-2 rounded-full bg-surface-tray px-3 py-2 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] transition-[box-shadow,opacity]',
                isDiffHighlighted && 'oq-diff-flicker-node ring-2 ring-sky-400',
                isFlowActive
                  ? 'ring-2 ring-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.22)]'
                  : isConnectTarget
                    ? 'ring-2 ring-sky-400 shadow-[0_0_0_4px_oklch(0.6_0.19_255/22%)]'
                    : selected
                      ? 'ring-2 ring-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.22)]'
                      : isStart
                        ? 'ring-sky-500/45'
                        : 'ring-indigo-400/40',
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
                  ? 'Hentikan simulasi alur (Flow It)'
                  : 'Putar simulasi alur (Flow It)'
              }
              title={isFlowPlaying ? 'Stop Flow It' : 'Flow It'}
              className={cn(
                'nodrag nopan inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400',
                isFlowPlaying
                  ? 'bg-rose-500/22 text-rose-700 hover:bg-rose-500/32 dark:text-rose-300'
                  : 'bg-sky-500/20 text-sky-700 hover:bg-sky-500/32 dark:text-sky-300',
              )}
            >
              {isFlowPlaying ? (
                <SquareIcon className="size-2.5 fill-current" aria-hidden="true" />
              ) : (
                <PlayIcon className="size-3 fill-current" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span
              className={cn(
                'inline-flex size-5 shrink-0 items-center justify-center rounded-md',
                isFlowActive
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

const FlowchartQuestionNodeCard = memo(function FlowchartQuestionNodeCard({
  data,
  dragging,
  selected,
}: NodeProps<FlowchartQuestionNode>) {
  const {
    question,
    orderNumber,
    totalQuestions = 1,
    promptPreview,
    targetSummary,
    unreachable,
    hasDetachedOutgoing,
    orientation,
    isDropTarget,
    isConnectTarget,
    isFlowDimmed,
    isFlowActive,
    isFlowLoadingAudio,
    isFlowPlayingAudio,
    isBranchDimmed,
    isBranchHighlighted,
    diffBadge,
    isDiffHighlighted,
    onEditQuestion,
    onDeleteQuestion,
    onOpenColorPicker,
  } = data;
  const isVertical = orientation === 'vertical';
  const isSimpleView = data.nodeViewMode === 'simple';
  const fullPromptText = question.prompt.trim() || '(Pertanyaan belum ditulis)';
  const isDisabled = Boolean(question.disabled);
  const visuallyDimmed = Boolean(isFlowDimmed || isBranchDimmed);
  const isBinary = question.type === 'binary';
  const hasAudio = Boolean(question.promptAudioUrl.trim());
  const hasSrt = Boolean(question.promptAudioSrt?.trim());
  const nodeShape = resolveEffectiveNodeShape(question.nodeShape);
  const canDelete = totalQuestions > 1;
  const [tooltipOpen, setTooltipOpen] = useState(false);

  const shelterTone = isDisabled ? 'neutral' : isBinary ? 'warning' : 'sky';
  const { cardStyle, shelterStyle } = buildCustomNodeStyleProps(question.nodeColor, {
    isDisabled: isDisabled || isBranchDimmed,
    isHighlighted: Boolean(selected || isFlowActive || isBranchHighlighted || isDiffHighlighted),
  });
  const isDetached = Boolean(unreachable || hasDetachedOutgoing);
  const subStatusLabel = isDisabled
    ? 'Nonaktif'
    : isDetached
      ? 'Terputus'
      : isBinary
        ? 'Pilihan'
        : 'Suara';

  return (
    <Tooltip
      open={!dragging && !visuallyDimmed && tooltipOpen}
      onOpenChange={(next) => setTooltipOpen(next)}
    >
      <div
        className={cn(
          'group/fnode relative w-[224px] transition-opacity',
          visuallyDimmed && 'pointer-events-none opacity-30 grayscale',
        )}
      >
        {diffBadge ? (
          <div className="pointer-events-none absolute -top-5 right-1 z-20 rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-semibold text-slate-950 shadow-sm">
            {diffBadge}
          </div>
        ) : null}
        {isDropTarget ? (
          <div className="pointer-events-none absolute -top-6 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground shadow-sm">
            Lepas untuk tukar urutan
          </div>
        ) : isConnectTarget ? (
          <div className="pointer-events-none absolute -top-6 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-sky-500 px-2 py-0.5 text-[10px] font-medium text-white shadow-sm">
            Lepas untuk sambungkan
          </div>
        ) : null}

        <TooltipTrigger
          render={
            <div
              data-testid={`flowchart-node-${question.id}`}
              data-shape={nodeShape}
              data-view-mode={isSimpleView ? 'simple' : 'standard'}
              className={cn(
                'relative w-[224px] rounded-xl bg-surface-tray p-1 ring-1 transition-[box-shadow,opacity]',
                isDiffHighlighted
                  ? 'oq-diff-flicker-node ring-2 ring-amber-400'
                  : isFlowActive
                    ? 'ring-2 ring-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.24)]'
                    : isBranchHighlighted
                      ? 'ring-2 ring-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.22)]'
                      : isDropTarget
                        ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.6_0.19_255/20%)]'
                        : isConnectTarget
                          ? 'ring-2 ring-sky-400 shadow-[0_0_0_4px_oklch(0.6_0.19_255/24%)]'
                          : selected
                            ? 'ring-2 ring-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.24)]'
                            : 'ring-border/80 shadow-[var(--shadow-clerk-tray)] hover:ring-sky-400/40',
                isDisabled && 'opacity-55',
              )}
            />
          }
        >
          <Handle
            type="target"
            position={isVertical ? Position.Top : Position.Left}
            aria-label={`Titik masuk pertanyaan ${orderNumber}`}
            className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
          />

          <div
            style={cardStyle}
            className={cn(
              'flex rounded-[9px] border border-border/75 bg-card shadow-[var(--shadow-clerk-card)] transition-colors',
              isSimpleView
                ? 'min-h-[54px] items-center px-3 py-2.5'
                : 'min-h-[68px] items-center gap-2.5 px-2.5 py-2',
              isFlowLoadingAudio && 'skeleton-shimmer',
            )}
          >
            {isSimpleView ? (
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="whitespace-pre-wrap break-words text-[11.5px] leading-relaxed font-medium text-foreground">
                  {fullPromptText}
                </p>
                {isFlowLoadingAudio ? (
                  <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-medium text-foreground">
                    <Spinner className="size-3 shrink-0 text-sky-400" aria-hidden="true" />
                    <span className="truncate">Memproses audio...</span>
                  </span>
                ) : isFlowPlayingAudio ? (
                  <NodeCardInlineSpectrum />
                ) : null}
              </div>
            ) : (
              <>
                <SkeuomorphicShelter size="sm" tone={shelterTone} style={shelterStyle}>
                  {orderNumber}
                </SkeuomorphicShelter>

                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[11px] leading-snug font-medium text-foreground">
                    {promptPreview}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    {isFlowLoadingAudio ? (
                      <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-medium text-foreground">
                        <Spinner className="size-3 shrink-0 text-sky-400" aria-hidden="true" />
                        <span className="truncate">Memproses audio...</span>
                      </span>
                    ) : isFlowPlayingAudio ? (
                      <NodeCardInlineSpectrum />
                    ) : (
                      <p
                        className={cn(
                          'truncate text-[10px]',
                          isDetached ? 'font-medium text-rose-700 dark:text-rose-400' : 'text-muted-foreground',
                        )}
                      >
                        {subStatusLabel}
                      </p>
                    )}

                    {onOpenColorPicker || onEditQuestion || onDeleteQuestion ? (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        className={cn(
                          'nodrag nopan flex shrink-0 items-center gap-0.5 transition-opacity duration-150',
                          selected
                            ? 'opacity-100'
                            : 'opacity-0 group-hover/fnode:opacity-100 group-focus-within/fnode:opacity-100 [@media(hover:none)]:opacity-100',
                        )}
                      >
                        {onOpenColorPicker ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Ubah warna pertanyaan #${orderNumber}`}
                            title={`Ubah warna node #${orderNumber}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenColorPicker(question.id);
                            }}
                            className="size-5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <PaletteIcon className="size-3" aria-hidden="true" />
                          </Button>
                        ) : null}

                        {onEditQuestion ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Edit pertanyaan #${orderNumber}`}
                            title={`Edit pertanyaan #${orderNumber}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditQuestion(question.id);
                            }}
                            className="size-5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <PencilIcon className="size-3" aria-hidden="true" />
                          </Button>
                        ) : null}

                        {onDeleteQuestion ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label={`Hapus pertanyaan #${orderNumber}`}
                            title={
                              canDelete
                                ? `Hapus pertanyaan #${orderNumber}`
                                : 'Minimal harus ada 1 pertanyaan'
                            }
                            disabled={!canDelete}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteQuestion(question.id);
                            }}
                            className="size-5 rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                          >
                            <Trash2Icon className="size-3" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </div>

          {isBinary ? (
            <>
              <Handle
                type="source"
                id="positiveNext"
                position={isVertical ? Position.Bottom : Position.Right}
                style={isVertical ? { left: '34%' } : { top: '32%' }}
                aria-label={`Jalur ${question.positiveLabel || 'Ya'} pertanyaan ${orderNumber}`}
                className="!size-2.5 !border-2 !border-[#070a12] !bg-emerald-400"
              />
              <Handle
                type="source"
                id="negativeNext"
                position={isVertical ? Position.Bottom : Position.Right}
                style={isVertical ? { left: '66%' } : { top: '68%' }}
                aria-label={`Jalur ${question.negativeLabel || 'Tidak'} pertanyaan ${orderNumber}`}
                className="!size-2.5 !border-2 !border-[#070a12] !bg-amber-400"
              />
            </>
          ) : (
            <Handle
              type="source"
              id="next"
              position={isVertical ? Position.Bottom : Position.Right}
              aria-label={`Jalur lanjut pertanyaan ${orderNumber}`}
              className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
            />
          )}
        </TooltipTrigger>
      </div>

      <TooltipContent
        side="top"
        sideOffset={8}
        className="max-w-xs flex-col items-start gap-2 px-3.5 py-2.5 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-semibold">
            Pertanyaan #{orderNumber} ({isBinary ? 'Pilihan' : 'Suara'})
          </span>
          <Badge className="bg-background/14 text-background dark:bg-slate-900/12 dark:text-slate-900">
            {isDisabled ? 'Nonaktif' : question.type === 'open' && question.optional ? 'Opsional' : 'Aktif'}
          </Badge>
        </div>

        <p className="text-xs leading-relaxed">
          {question.prompt.trim() || '(Teks pertanyaan belum diisi)'}
        </p>

        {question.helper.trim() ? (
          <p className="text-[11px] opacity-80">{question.helper.trim()}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5 border-t border-background/15 pt-2">
          <Badge className="bg-background/14 text-background dark:bg-slate-900/12 dark:text-slate-900">
            {getFlowchartNodeShapeDescriptor(nodeShape).topologyName}
          </Badge>
          {question.type === 'open' ? (
            <Badge className="bg-background/14 text-background dark:bg-slate-900/12 dark:text-slate-900">
              Batas {question.maxAnswerSeconds} dtk
            </Badge>
          ) : null}
          <Badge
            className={
              hasAudio
                ? 'bg-sky-400/20 text-sky-200 dark:bg-sky-600/15 dark:text-sky-900'
                : 'bg-background/14 text-background dark:bg-slate-900/10 dark:text-slate-800'
            }
          >
            {hasAudio ? 'Ada audio' : 'Tanpa audio'}
          </Badge>
          {hasAudio ? (
            <Badge
              className={
                hasSrt
                  ? 'bg-emerald-400/20 text-emerald-200 dark:bg-emerald-600/15 dark:text-emerald-900'
                  : 'bg-amber-400/22 text-amber-200 dark:bg-amber-500/22 dark:text-amber-900'
              }
            >
              {hasSrt ? 'Ada SRT' : 'Tanpa SRT'}
            </Badge>
          ) : null}
        </div>

        <p className="text-[11px] font-medium opacity-95">{targetSummary}</p>
      </TooltipContent>
    </Tooltip>
  );
});

export const FLOWCHART_NODE_TYPES = {
  question: FlowchartQuestionNodeCard,
  boundary: FlowchartBoundaryNodeCard,
} as const;
