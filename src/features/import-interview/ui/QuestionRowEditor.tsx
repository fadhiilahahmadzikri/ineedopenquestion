'use client';

import { useEffect, useRef } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon, PencilIcon, Trash2Icon, Volume2Icon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';
import { Badge } from '@/shared/ui/badge';
import { Checkbox } from '@/shared/ui/checkbox';
import { MilestoneTreeItem } from '@/shared/ui/milestone-tree';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import type { BuilderQuestion } from '../model/builder';

export type QuestionBulkSrtStatus = 'idle' | 'processing' | 'done' | 'error';

const LONG_PRESS_MS = 420;
const LONG_PRESS_MOVE_THRESHOLD_PX = 8;

interface QuestionRowEditorProps {
  question: BuilderQuestion;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  canDelete: boolean;
  dragDisabled: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  bulkStatus?: QuestionBulkSrtStatus;
  onOpenEditor: () => void;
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
  bulkStatus = 'idle',
  onOpenEditor,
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
    transform,
    transition,
    isDragging,
  } = useSortable({ id: q.id, disabled: dragDisabled || selectionMode });

  const longPressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  useEffect(() => clearLongPressTimer, []);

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
  const hasSrt = Boolean(hasAudio && q.promptAudioSrt?.trim());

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

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        'relative z-0 border-b border-border/50 last:border-b-0',
        isSelected && 'bg-primary/[0.06]',
        isDragging && 'z-20 rounded-xl bg-card/95 shadow-lg ring-1 ring-primary/40',
      )}
    >
      <MilestoneTreeItem
        isFirst={isFirst}
        isLast={isLast}
        hasError={hasRowError}
        shelter={<SkeuomorphicShelter tone={shelterTone}>{shelterContent}</SkeuomorphicShelter>}
      >
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              if (selectionMode || (e.pointerType === 'mouse' && e.button !== 0)) return;
              longPressFiredRef.current = false;
              pressStartRef.current = { x: e.clientX, y: e.clientY };
              clearLongPressTimer();
              pressStartRef.current = { x: e.clientX, y: e.clientY };
              longPressTimerRef.current = window.setTimeout(() => {
                longPressFiredRef.current = true;
                clearLongPressTimer();
                onEnterSelectionMode?.();
              }, LONG_PRESS_MS);
            }}
            onPointerMove={(e) => {
              const start = pressStartRef.current;
              if (!start) return;
              if (
                Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_MOVE_THRESHOLD_PX
              ) {
                clearLongPressTimer();
              }
            }}
            onPointerUp={clearLongPressTimer}
            onPointerCancel={clearLongPressTimer}
            onPointerLeave={clearLongPressTimer}
            onClick={() => {
              if (longPressFiredRef.current) {
                longPressFiredRef.current = false;
                return;
              }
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
            <p className="truncate text-sm font-medium text-foreground">{preview}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="squircleNeutral">{q.id}</Badge>
              <Badge variant={q.type === 'open' ? 'squircleSky' : 'squircleViolet'}>
                {q.type === 'open' ? 'Membutuhkan suara' : 'Membutuhkan pilihan'}
              </Badge>
              {isDisabled ? <Badge variant="squircleNeutral">Nonaktif</Badge> : null}
              {hasAudio ? (
                <Badge variant="squircleAmber">
                  <Volume2Icon className="size-3" aria-hidden="true" />
                  Audio
                </Badge>
              ) : null}
              {hasSrt ? <Badge variant="squircleEmerald">SRT</Badge> : null}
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
                <div className="flex items-center px-1">
                  <Switch
                    checked={!isDisabled}
                    onCheckedChange={(checked) => onToggleActive?.(Boolean(checked))}
                    aria-label={
                      isDisabled
                        ? `Aktifkan pertanyaan ${idx + 1}`
                        : `Nonaktifkan pertanyaan ${idx + 1}`
                    }
                  />
                </div>
                <button
                  type="button"
                  disabled={dragDisabled}
                  aria-label={`Geser urutan pertanyaan ${idx + 1}`}
                  title={
                    dragDisabled
                      ? 'Reset filter untuk mengubah urutan'
                      : 'Seret untuk mengubah urutan'
                  }
                  className={cn(
                    'inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none',
                    'hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                    dragDisabled
                      ? 'cursor-not-allowed opacity-35'
                      : 'cursor-grab active:cursor-grabbing',
                  )}
                  {...attributes}
                  {...listeners}
                >
                  <GripVerticalIcon className="size-4" aria-hidden="true" />
                </button>
                <ActionIconButton
                  label="Ubah pertanyaan"
                  onClick={onOpenEditor}
                  icon={<PencilIcon className="size-4" aria-hidden="true" />}
                />
                <ActionIconButton
                  label="Hapus pertanyaan"
                  disabled={!canDelete}
                  onClick={onRequestDelete}
                  className="text-muted-foreground hover:text-destructive"
                  icon={<Trash2Icon className="size-4" aria-hidden="true" />}
                />
              </>
            )}
          </div>
        </div>
      </MilestoneTreeItem>
    </div>
  );
}
