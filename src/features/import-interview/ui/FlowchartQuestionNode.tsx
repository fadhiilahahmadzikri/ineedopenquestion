'use client';

import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CheckCircle2Icon, PlayIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type {
  FlowchartBoundaryNode,
  FlowchartQuestionNode,
} from '../model/interview-flowchart';

const FlowchartBoundaryNodeCard = memo(function FlowchartBoundaryNodeCard({
  data,
}: NodeProps<FlowchartBoundaryNode>) {
  const isStart = data.kind === 'start';

  return (
    <div
      className={cn(
        'relative flex h-[44px] w-[132px] items-center gap-2 rounded-xl bg-surface-tray px-3 py-2 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)]',
        isStart ? 'ring-sky-500/35' : 'ring-border/80',
      )}
    >
      {!isStart ? (
        <Handle
          type="target"
          position={Position.Left}
          aria-label="Titik masuk Selesai"
          className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
        />
      ) : null}

      <span
        className={cn(
          'inline-flex size-5 shrink-0 items-center justify-center rounded-md',
          isStart ? 'bg-sky-500/15 text-sky-400' : 'bg-muted text-muted-foreground',
        )}
      >
        {isStart ? (
          <PlayIcon className="size-3" aria-hidden="true" />
        ) : (
          <CheckCircle2Icon className="size-3" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold leading-tight text-foreground">{data.label}</p>
        <p className="truncate text-[10px] leading-tight text-muted-foreground">{data.subtitle}</p>
      </div>

      {isStart ? (
        <Handle
          type="source"
          id="start"
          position={Position.Right}
          aria-label="Titik keluar Mulai"
          className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
        />
      ) : null}
    </div>
  );
});

const FlowchartQuestionNodeCard = memo(function FlowchartQuestionNodeCard({
  data,
  dragging,
  selected,
}: NodeProps<FlowchartQuestionNode>) {
  const { question, orderNumber, promptPreview, targetSummary, unreachable, isDropTarget } = data;
  const isDisabled = Boolean(question.disabled);
  const isBinary = question.type === 'binary';
  const hasAudio = Boolean(question.promptAudioUrl.trim());
  const hasSrt = Boolean(question.promptAudioSrt?.trim());

  const shelterTone = isDisabled ? 'neutral' : isBinary ? 'warning' : 'sky';
  const subStatusLabel = isDisabled
    ? 'Nonaktif'
    : unreachable
      ? 'Terputus'
      : isBinary
        ? 'Pilihan'
        : 'Suara';

  return (
    <Tooltip open={dragging ? false : undefined}>
      <div className="relative w-[224px]">
        {isDropTarget ? (
          <div className="pointer-events-none absolute -top-6 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground shadow-sm">
            Lepas untuk tukar urutan
          </div>
        ) : null}

        <TooltipTrigger
          render={
            <div
              data-testid={`flowchart-node-${question.id}`}
              className={cn(
                'relative w-[224px] rounded-xl bg-surface-tray p-1 ring-1 transition-all',
                isDropTarget
                  ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.6_0.19_255/20%)]'
                  : selected
                    ? 'ring-sky-400/70 shadow-[var(--shadow-clerk-tray)]'
                    : 'ring-border/80 shadow-[var(--shadow-clerk-tray)] hover:ring-sky-400/40',
                isDisabled && 'opacity-55',
              )}
            />
          }
        >
          <Handle
            type="target"
            position={Position.Left}
            aria-label={`Titik masuk pertanyaan ${orderNumber}`}
            className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
          />

          <div className="flex min-h-[68px] items-center gap-2.5 rounded-[9px] bg-card px-2.5 py-2 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
            <SkeuomorphicShelter size="sm" tone={shelterTone}>
              {orderNumber}
            </SkeuomorphicShelter>

            <div className="min-w-0 flex-1 pr-2">
              <p className="line-clamp-2 text-[11px] leading-snug font-medium text-foreground">
                {promptPreview}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{subStatusLabel}</p>
            </div>
          </div>

          {isBinary ? (
            <>
              <Handle
                type="source"
                id="positiveNext"
                position={Position.Right}
                style={{ top: '32%' }}
                aria-label={`Jalur ${question.positiveLabel || 'Ya'} pertanyaan ${orderNumber}`}
                className="!size-2.5 !border-2 !border-[#070a12] !bg-emerald-400"
              />
              <Handle
                type="source"
                id="negativeNext"
                position={Position.Right}
                style={{ top: '68%' }}
                aria-label={`Jalur ${question.negativeLabel || 'Tidak'} pertanyaan ${orderNumber}`}
                className="!size-2.5 !border-2 !border-[#070a12] !bg-amber-400"
              />
            </>
          ) : (
            <Handle
              type="source"
              id="next"
              position={Position.Right}
              aria-label={`Jalur lanjut pertanyaan ${orderNumber}`}
              className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
            />
          )}
        </TooltipTrigger>
      </div>

      <TooltipContent
        side="top"
        sideOffset={8}
        className="max-w-xs flex-col items-start gap-1.5 px-3.5 py-2.5 text-left"
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="font-semibold">
            Pertanyaan #{orderNumber} ({isBinary ? 'Pilihan' : 'Suara'})
          </span>
          <span className="text-[11px] opacity-80">
            {isDisabled ? 'Nonaktif' : question.type === 'open' && question.optional ? 'Opsional' : 'Aktif'}
          </span>
        </div>

        <p className="text-xs leading-relaxed">
          {question.prompt.trim() || '(Teks pertanyaan belum diisi)'}
        </p>

        {question.helper.trim() ? (
          <p className="text-[11px] opacity-80">{question.helper.trim()}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-background/15 pt-1.5 text-[11px] opacity-85">
          {question.type === 'open' ? <span>Batas {question.maxAnswerSeconds} dtk</span> : null}
          <span>{hasAudio ? 'Ada audio' : 'Tanpa audio'}</span>
          {hasAudio ? <span>{hasSrt ? 'Ada SRT' : 'Tanpa SRT'}</span> : null}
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
