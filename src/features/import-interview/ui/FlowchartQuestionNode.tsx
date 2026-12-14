'use client';

import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { PaletteIcon, PencilIcon, Trash2Icon, VideoIcon } from 'lucide-react';
import { resolveQuestionMediaPresentation } from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  buildCustomNodeStyleProps,
  buildFlowchartNodeHighlightStyle,
  type FlowchartHighlightTone,
} from '../lib/node-color';
import {
  getFlowchartNodeShapeDescriptor,
  resolveEffectiveNodeShape,
} from '../lib/node-shape';
import { useFlowItSpectrum } from '../model/flow-it-spectrum-context';
import type { FlowchartQuestionNode } from '../model/interview-flowchart';
import { FlowchartBoundaryNodeCard } from './FlowchartBoundaryNode';
import { FlowchartNodeInlineMedia } from './FlowchartNodeInlineMedia';

function NodeCardInlineSpectrum() {
  const levels = useFlowItSpectrum();
  return (
    <AudioWaveform
      data-slot="node-inline-spectrum"
      ariaLabel="Spektrum audio pertanyaan aktif"
      variant="compact"
      colorVariant="white"
      levels={levels}
    />
  );
}

function NodeCardAudioProcessingIndicator() {
  return (
    <GranularProcessingIndicator
      variant="orbital-breath"
      size="xs"
      shelter="none"
      surfaceTone="adaptive"
      messages="Memproses audio"
      ariaLabel="Memproses audio"
    />
  );
}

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
    isFlowVisited,
    isFlowLoadingAudio,
    isFlowPlayingAudio,
    isFlowPlayingMedia,
    isSessionEdited,
    isBranchDimmed,
    isBranchHighlighted,
    highlightWidth: rawHighlightWidth,
    diffBadge,
    isDiffHighlighted,
    onEditQuestion,
    onDeleteQuestion,
    onOpenColorPicker,
    onCompleteFlowMedia,
  } = data;
  const highlightWidth = rawHighlightWidth ?? FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX;
  const isVertical = orientation === 'vertical';
  const isSimpleView = data.nodeViewMode === 'simple';
  const fullPromptText = question.prompt.trim() || '(Pertanyaan belum ditulis)';
  const isDisabled = Boolean(question.disabled);
  const visuallyDimmed = Boolean(isFlowDimmed || isBranchDimmed);
  const isBinary = question.type === 'binary';
  const hasAudio = Boolean(question.promptAudioUrl.trim());
  const hasSrt = Boolean(question.promptAudioSrt?.trim());
  const promptMedia = resolveQuestionMediaPresentation(question.promptMedia, {
    adminPreview: true,
  });
  const isShowingInlineMedia = Boolean(isFlowPlayingMedia && promptMedia);
  const nodeShape = resolveEffectiveNodeShape(question.nodeShape);
  const canDelete = totalQuestions > 1;
  const [tooltipOpen, setTooltipOpen] = useState(false);

  const highlightTone: FlowchartHighlightTone | null = isDiffHighlighted
    ? 'diff'
    : isFlowActive
      ? 'flowActive'
      : isFlowVisited
        ? 'flowVisited'
        : isBranchHighlighted || isDropTarget || isConnectTarget
          ? 'branch'
          : selected
            ? 'selection'
            : null;
  const highlightStyle = buildFlowchartNodeHighlightStyle(highlightTone, highlightWidth);

  const shelterTone = isDisabled ? 'neutral' : isBinary ? 'warning' : 'sky';
  const { cardStyle, shelterStyle } = buildCustomNodeStyleProps(question.nodeColor, {
    isDisabled: isDisabled || isBranchDimmed,
    isHighlighted: Boolean(highlightTone),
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
          'group/fnode relative transition-[width,opacity] duration-300 ease-out',
          isShowingInlineMedia ? 'w-[320px]' : 'w-[224px]',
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
              data-flow-morph={isShowingInlineMedia ? 'media' : undefined}
              data-session-edited={isSessionEdited ? 'true' : undefined}
              data-highlight-width={highlightTone ? highlightWidth : undefined}
              style={highlightStyle}
              className={cn(
                'relative rounded-xl bg-surface-tray p-1 ring-1 transition-[width,box-shadow,opacity] duration-300 ease-out',
                isShowingInlineMedia ? 'w-[320px]' : 'w-[224px]',
                isDiffHighlighted && 'oq-diff-flicker-node',
                !highlightTone &&
                  'ring-border/80 shadow-[var(--shadow-clerk-tray)] hover:ring-sky-400/40',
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
              'relative flex flex-col overflow-hidden rounded-[9px] border border-border/75 bg-card shadow-[var(--shadow-clerk-card)] transition-all duration-300',
              isSimpleView
                ? 'min-h-[54px] justify-center px-3 py-2.5'
                : 'min-h-[68px] justify-center px-2.5 py-2',
              isFlowLoadingAudio && 'skeleton-shimmer',
            )}
          >
            {isSessionEdited ? (
              <>
                <span
                  aria-hidden="true"
                  data-slot="session-edited-shader"
                  className="oq-session-edited-shader"
                />
                <span className="sr-only">Diubah pada sesi ini</span>
              </>
            ) : null}
            <div className={cn('relative z-[1] flex w-full items-center', !isSimpleView && 'gap-2.5')}>
              {isSimpleView ? (
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="whitespace-pre-wrap break-words text-[11.5px] leading-relaxed font-medium text-foreground">
                    {fullPromptText}
                  </p>
                  {isFlowLoadingAudio ? (
                    <NodeCardAudioProcessingIndicator />
                  ) : isFlowPlayingAudio ? (
                    <NodeCardInlineSpectrum />
                  ) : null}
                </div>
              ) : (
                <>
                  <SkeuomorphicShelter size="sm" tone={shelterTone} style={shelterStyle} className="relative z-[1]">
                    {orderNumber}
                  </SkeuomorphicShelter>

                  <div className="relative z-[1] min-w-0 flex-1">
                    <p className="line-clamp-2 text-[11px] leading-snug font-medium text-foreground">
                      {promptPreview}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      {isFlowLoadingAudio ? (
                        <NodeCardAudioProcessingIndicator />
                      ) : isFlowPlayingAudio ? (
                        <NodeCardInlineSpectrum />
                      ) : (
                        <div className="flex min-w-0 items-center gap-1.5">
                          <p
                            className={cn(
                              'truncate text-[10px]',
                              isDetached ? 'font-medium text-rose-700 dark:text-rose-400' : 'text-muted-foreground',
                            )}
                          >
                            {subStatusLabel}
                          </p>
                          {promptMedia ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/15 px-1 py-0.5 text-[9px] font-medium text-sky-400">
                              <VideoIcon className="size-2.5" aria-hidden="true" />
                              Media
                            </span>
                          ) : null}
                        </div>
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

            {isShowingInlineMedia && promptMedia ? (
              <FlowchartNodeInlineMedia
                questionId={question.id}
                questionPrompt={question.prompt}
                media={promptMedia}
                isBinary={isBinary}
                isPaused={!onCompleteFlowMedia}
                onComplete={onCompleteFlowMedia}
              />
            ) : null}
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
          {promptMedia ? (
            <Badge className="bg-sky-400/20 text-sky-200 dark:bg-sky-600/15 dark:text-sky-900">
              Media: {promptMedia.providerLabel}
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
