'use client';

import { useRef } from 'react';
import {
  CaptionsIcon,
  CheckCircle2Icon,
  CopyIcon,
  FilmIcon,
  GitBranchIcon,
  MoreVerticalIcon,
  PencilIcon,
  PowerIcon,
  SpeechIcon,
  Trash2Icon,
  Volume2Icon,
} from 'lucide-react';
import { useLongPress, useSortableRow } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  HoldDistortionOverlay,
  useOptionalHoldDistortionStage,
} from '@/shared/ui/hold-distortion';
import { MilestoneTreeItem } from '@/shared/ui/milestone-tree';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { SortableDragHandle } from '@/shared/ui/sortable-list';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { BuilderQuestion } from '../model/builder';
import type { QuestionBulkSrtStatus } from '../model/bulk-srt-utils';
import { buildSearchTargetDomProps } from '../lib/builder-search-dom';

interface QuestionRowEditorProps {
  question: BuilderQuestion;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  canDelete: boolean;
  dragDisabled: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  isSessionEdited?: boolean;
  isJumpHighlighted?: boolean;
  bulkStatus?: QuestionBulkSrtStatus;
  onOpenEditor: () => void;
  onCopyContext?: () => void;
  onRequestDelete: () => void;
  onToggleActive?: (active: boolean) => void;
  onEnterSelectionMode?: () => void;
  onToggleSelect?: () => void;
  getError?: (path: string) => string | undefined;
}

export function QuestionRowEditor({
  question: q,
  index: idx,
  isFirst,
  isLast,
  canDelete,
  dragDisabled,
  selectionMode = false,
  isSelected = false,
  isSessionEdited = false,
  isJumpHighlighted = false,
  bulkStatus = 'idle',
  onOpenEditor,
  onCopyContext,
  onRequestDelete,
  onToggleActive,
  onEnterSelectionMode,
  onToggleSelect,
  getError,
}: QuestionRowEditorProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transformStyle,
    transition,
    isDragging,
  } = useSortableRow({ id: q.id, disabled: dragDisabled || selectionMode });

  const rowRef = useRef<HTMLDivElement | null>(null);
  const stageBridge = useOptionalHoldDistortionStage();
  const longPress = useLongPress({
    disabled: selectionMode,
    targetRef: rowRef,
    sourceId: q.id,
    stageBridge,
    onLongPress: () => onEnterSelectionMode?.(),
  });

  const preview = q.prompt.trim() || '(Pertanyaan belum ditulis)';
  const isDisabled = Boolean(q.disabled);
  const promptError = getError?.(`questions.${idx}.prompt`);
  const audioError = getError?.(`questions.${idx}.promptAudioUrl`);
  const nextError = getError?.(`questions.${idx}.next`);
  const helperError = getError?.(`questions.${idx}.helper`);
  const maxSecondsError = getError?.(`questions.${idx}.maxAnswerSeconds`);
  const hasBranchError = Boolean(
    getError?.(`questions.${idx}.positiveLabel`) ||
      getError?.(`questions.${idx}.positiveNext`) ||
      getError?.(`questions.${idx}.negativeLabel`) ||
      getError?.(`questions.${idx}.negativeNext`),
  );
  const hasRowError = Boolean(
    promptError || audioError || nextError || helperError || maxSecondsError || hasBranchError,
  );
  const hasAudio = Boolean(q.promptAudioUrl.trim());
  const hasPostMediaAudio = Boolean(
    q.promptMedia?.url?.trim() && q.promptMedia?.postMediaAudioUrl?.trim(),
  );
  const hasSrt = Boolean(
    (hasAudio && q.promptAudioSrt?.trim()) ||
      (hasPostMediaAudio && q.promptMedia?.postMediaAudioSrt?.trim()),
  );
  const hasMedia = Boolean(q.promptMedia?.url?.trim());

  const shelterTone =
    bulkStatus === 'done'
      ? 'success'
      : bulkStatus === 'processing'
        ? 'warning'
        : bulkStatus === 'error'
          ? 'danger'
          : 'neutral';

  const shelterContent =
    bulkStatus === 'processing' ? (
      <Spinner className="size-4" aria-label={`Membuat SRT pertanyaan ${idx + 1}`} />
    ) : bulkStatus === 'done' ? (
      <AnimatedSuccessCheck size="sm" />
    ) : (
      <span>{idx + 1}</span>
    );

  const targetDomProps = buildSearchTargetDomProps(
    `builder-question-${q.id}`,
    isJumpHighlighted ? `builder-question-${q.id}` : null,
    'hold-distortion-target relative overflow-hidden',
  );

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: transformStyle,
        transition,
      }}
      className={cn(
        'relative z-0',
        isSelected && 'bg-primary/[0.06]',
        isDragging && 'z-20 rounded-xl bg-card/95 shadow-lg ring-1 ring-primary/40',
      )}
    >
      <div
        ref={rowRef}
        data-session-edited={isSessionEdited ? 'true' : undefined}
        {...targetDomProps}
      >
        {isSessionEdited ? (
          <>
            <span
              aria-hidden="true"
              data-slot="session-edited-shader"
              className="oq-session-edited-shader z-[1]"
            />
            <span className="sr-only">Diubah pada sesi ini</span>
          </>
        ) : null}
        {!stageBridge ? (
          <HoldDistortionOverlay subscribe={longPress.subscribeDistortion} />
        ) : null}
        <MilestoneTreeItem
          isFirst={isFirst}
          isLast={isLast}
          hasError={hasRowError}
          className="relative z-[2]"
          shelter={<SkeuomorphicShelter tone={shelterTone}>{shelterContent}</SkeuomorphicShelter>}
        >
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onPointerDown={longPress.onPointerDown}
              onPointerMove={longPress.onPointerMove}
              onPointerUp={longPress.onPointerUp}
              onPointerCancel={longPress.onPointerCancel}
              onPointerLeave={longPress.onPointerLeave}
              onClick={() => {
                if (longPress.consumeLongPress()) return;
                if (selectionMode) {
                  onToggleSelect?.();
                  return;
                }
                onOpenEditor();
              }}
              aria-label={
                selectionMode
                  ? `Pilih pertanyaan ${idx + 1}: ${preview}`
                  : `Ubah pertanyaan ${idx + 1}: ${preview}`
              }
              className={cn(
                'flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 text-left select-none outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring',
                isDisabled && 'opacity-55',
              )}
            >
              <p data-hold-impact="content" className="truncate text-sm font-medium text-foreground">
                {preview}
              </p>
              <div data-hold-impact="badge" className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={q.type === 'open' ? 'squircleSky' : 'squircleViolet'}
                title={q.type === 'open' ? 'Membutuhkan suara' : 'Membutuhkan pilihan'}
              >
                {q.type === 'open' ? (
                  <SpeechIcon aria-hidden="true" />
                ) : (
                  <GitBranchIcon aria-hidden="true" />
                )}
                <span className="sr-only md:not-sr-only">
                  {q.type === 'open' ? 'Membutuhkan suara' : 'Membutuhkan pilihan'}
                </span>
              </Badge>
              {isDisabled ? <Badge variant="squircleNeutral">Nonaktif</Badge> : null}
              {hasAudio ? (
                <Badge variant="squircleAmber" title="Audio tersedia">
                  <Volume2Icon aria-hidden="true" />
                  <span className="sr-only md:not-sr-only">Audio</span>
                </Badge>
              ) : null}
              {hasSrt ? (
                <Badge variant="squircleEmerald" title="Transkrip SRT tersedia">
                  <CaptionsIcon aria-hidden="true" />
                  <span className="sr-only md:not-sr-only">SRT</span>
                </Badge>
              ) : null}
              {hasMedia ? (
                <Badge
                  variant="squircleSky"
                  title={
                    hasPostMediaAudio
                      ? 'Media pendamping + audio penutup tersedia'
                      : 'Media pendamping tersedia'
                  }
                >
                  <FilmIcon aria-hidden="true" />
                  <span className="sr-only md:not-sr-only">
                    {hasPostMediaAudio ? 'Media + Penutup' : 'Media'}
                  </span>
                </Badge>
              ) : null}
              {hasRowError ? <Badge variant="squircleDestructive">Perlu perbaikan</Badge> : null}
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1" data-row-control="true">
            {selectionMode ? (
              <Checkbox
                checked={isSelected}
                onCheckedChange={() => onToggleSelect?.()}
                aria-label={`Pilih pertanyaan ${idx + 1}`}
                className="size-8 rounded-lg border-border/80 [&>svg]:size-4"
              />
            ) : (
              <>
                <SortableDragHandle
                  attributes={attributes}
                  listeners={listeners}
                  disabled={dragDisabled}
                  ariaLabel={`Geser urutan pertanyaan ${idx + 1}`}
                  title={
                    dragDisabled
                      ? 'Reset filter untuk mengubah urutan'
                      : 'Seret untuk mengubah urutan'
                  }
                />
                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Opsi pertanyaan ${idx + 1}`}
                            />
                          }
                        />
                      }
                    >
                      <MoreVerticalIcon className="size-4" aria-hidden="true" />
                    </TooltipTrigger>
                    <TooltipContent>Opsi pertanyaan</TooltipContent>
                  </Tooltip>

                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem onClick={onOpenEditor}>
                      <PencilIcon aria-hidden="true" />
                      Ubah pertanyaan
                    </DropdownMenuItem>
                    {onCopyContext ? (
                      <DropdownMenuItem onClick={onCopyContext}>
                        <CopyIcon aria-hidden="true" />
                        Salin konteks
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem onClick={() => onToggleActive?.(isDisabled)}>
                      {isDisabled ? (
                        <CheckCircle2Icon aria-hidden="true" />
                      ) : (
                        <PowerIcon aria-hidden="true" />
                      )}
                      {isDisabled ? 'Aktifkan pertanyaan' : 'Nonaktifkan pertanyaan'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={!canDelete}
                      onClick={onRequestDelete}
                    >
                      <Trash2Icon aria-hidden="true" />
                      Hapus pertanyaan
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </div>
        </div>
      </MilestoneTreeItem>
      </div>
    </div>
  );
}
