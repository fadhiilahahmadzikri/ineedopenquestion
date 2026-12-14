'use client';

import { ArrowRightIcon, FilmIcon, PauseIcon } from 'lucide-react';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { PromptMediaPlayer } from '@/shared/ui/prompt-media';

interface FlowchartNodeInlineMediaProps {
  questionId: string;
  questionPrompt: string;
  media: ResolvedPromptMedia;
  isBinary: boolean;
  isPaused: boolean;
  onComplete?: (questionId: string) => void;
}

/**
 * Embedded inline media player rendered directly inside the morphed active flowchart node
 * during Flow-It simulation (without fullscreen takeover or screen rotation).
 */
export function FlowchartNodeInlineMedia({
  questionId,
  questionPrompt,
  media,
  isBinary,
  isPaused,
  onComplete,
}: FlowchartNodeInlineMediaProps) {
  return (
    <div
      data-slot="flowchart-node-inline-media"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="nodrag nopan relative z-[2] mt-2 flex w-full flex-col gap-2 border-t border-border/70 pt-2"
    >
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/15 bg-black shadow-inner">
        <PromptMediaPlayer
          media={media}
          title={questionPrompt || 'Media pertanyaan'}
          autoPlay={!isPaused}
          controls
          compact
          openExternalLabel="Buka di tab baru"
          onMediaEnded={() => onComplete?.(questionId)}
          className="size-full"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Badge variant="outline" className="gap-1 px-1.5 py-0.5 text-[10px]">
          <FilmIcon className="size-2.5" aria-hidden="true" />
          {media.providerLabel}
        </Badge>

        {isPaused ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
            <PauseIcon className="size-2.5" aria-hidden="true" />
            Dijeda
          </span>
        ) : onComplete ? (
          <Button
            type="button"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              onComplete(questionId);
            }}
            className="h-7 gap-1 px-2.5 text-[10px] font-semibold"
          >
            {isBinary ? 'Pilih Cabang' : 'Lanjut Alur'}
            <ArrowRightIcon className="size-3" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
