'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon, PencilIcon, Trash2Icon, Volume2Icon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';
import { Badge } from '@/shared/ui/badge';
import { MilestoneTreeItem } from '@/shared/ui/milestone-tree';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';
import type { BuilderQuestion } from '../model/builder';

export type QuestionBulkSrtStatus = 'idle' | 'processing' | 'done' | 'error';

interface QuestionRowEditorProps {
  question: BuilderQuestion;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  canDelete: boolean;
  dragDisabled: boolean;
  bulkStatus?: QuestionBulkSrtStatus;
  onOpenEditor: () => void;
  onRequestDelete: () => void;
  getError?: (path: string) => string | undefined;
}

export function QuestionRowEditor({
  question: q,
  index: idx,
  isFirst,
  isLast,
  canDelete,
  dragDisabled,
  bulkStatus = 'idle',
  onOpenEditor,
  onRequestDelete,
  getError,
}: QuestionRowEditorProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: q.id, disabled: dragDisabled });

  const preview = q.prompt.trim() || '(Pertanyaan belum ditulis)';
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
            onClick={onOpenEditor}
            aria-label={`Ubah pertanyaan ${idx + 1}: ${preview}`}
            className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 text-left outline-none focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="truncate text-sm font-medium text-foreground">{preview}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="squircleNeutral" className="font-mono">
                {q.id}
              </Badge>
              <Badge variant={q.type === 'open' ? 'squircleSky' : 'squircleViolet'}>
                {q.type === 'open' ? 'Membutuhkan suara' : 'Membutuhkan pilihan'}
              </Badge>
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

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              disabled={dragDisabled}
              aria-label={`Geser urutan pertanyaan ${idx + 1}`}
              title={dragDisabled ? 'Reset filter untuk mengubah urutan' : 'Seret untuk mengubah urutan'}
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
          </div>
        </div>
      </MilestoneTreeItem>
    </div>
  );
}
