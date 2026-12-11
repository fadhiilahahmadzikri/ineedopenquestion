'use client';

import { useState } from 'react';
import { ChevronUpIcon, GitCommitHorizontalIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { FlowchartDiffResult } from '../model/flowchart-diff';
import type { FlowchartHistoryEntry } from '../model/use-flowchart-history';
import { FlowchartHistoryContent } from './FlowchartHistorySidebar';

interface FlowchartHistoryDockProps {
  entries: readonly FlowchartHistoryEntry[];
  activeIndex: number;
  previewIndex: number | null;
  unsavedActionCount: number;
  previewDiff: FlowchartDiffResult | null;
  expanded: boolean;
  disabled?: boolean;
  onExpandedChange: (next: boolean) => void;
  onPreviewHistory: (index: number | null) => void;
  onCommitHistoryJump: (index: number) => void;
}

/**
 * Neutral Clerk-styled bottom-center history pill displaying exact unsaved action count.
 * Supports hover/click timeline popper with tooltips and morphs into the right sidebar.
 */
export function FlowchartHistoryDock({
  entries,
  activeIndex,
  previewIndex,
  unsavedActionCount,
  previewDiff,
  expanded,
  disabled = false,
  onExpandedChange,
  onPreviewHistory,
  onCommitHistoryJump,
}: FlowchartHistoryDockProps) {
  const [open, setOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const hasHistoryTimeline = entries.length > 1;
  if ((!hasHistoryTimeline && unsavedActionCount <= 0) || expanded) {
    return null;
  }

  const handleClosePopper = () => {
    setOpen(false);
    onPreviewHistory(null);
  };

  return (
    <div
      data-slot="flowchart-history-dock"
      onMouseEnter={() => {
        if (!disabled) setOpen(true);
      }}
      onMouseLeave={handleClosePopper}
      className="oq-bottom-toolbar-slide-up absolute inset-x-0 bottom-3 z-20 mx-auto hidden w-fit max-w-[calc(100%-1.5rem)] md:block"
    >
      <AnimatePresence initial={false}>
        {open && !disabled ? (
          <motion.div
            key="history-popper-clip"
            initial={prefersReducedMotion ? { opacity: 0, y: 8 } : { opacity: 0.78, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0, y: 8 } : { opacity: 0, y: 24 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.14, ease: 'easeOut' }
                : {
                    duration: 0.28,
                    ease: [0.32, 0.72, 0, 1],
                    opacity: { duration: 0.16, ease: 'easeOut' },
                  }
            }
            className="pb-2 will-change-transform"
          >
            <div
              role="region"
              aria-label="Linimasa perubahan flowchart"
              onMouseLeave={() => onPreviewHistory(null)}
              className="w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface-tray/96 p-1.5 ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-sm dark:ring-white/[0.08]"
            >
              <div className="rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]">
                <FlowchartHistoryContent
                  entries={entries}
                  activeIndex={activeIndex}
                  previewIndex={previewIndex}
                  previewDiff={previewDiff}
                  mode="popper"
                  onPreviewHistory={onPreviewHistory}
                  onCommitHistoryJump={(idx) => {
                    onCommitHistoryJump(idx);
                    setOpen(false);
                  }}
                  onToggleExpand={() => {
                    setOpen(false);
                    onExpandedChange(true);
                  }}
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              disabled={disabled}
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-label={
                unsavedActionCount > 0
                  ? `${unsavedActionCount} belum disimpan, buka pratinjau riwayat`
                  : 'Buka pratinjau riwayat perubahan'
              }
              className="mx-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-surface-tray/95 px-3 text-xs font-medium text-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] backdrop-blur-sm transition-colors hover:bg-card disabled:pointer-events-none disabled:opacity-45"
            >
              <GitCommitHorizontalIcon
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="tabular-nums">
                {unsavedActionCount > 0
                  ? `${unsavedActionCount} belum disimpan`
                  : `Riwayat (${entries.length - 1})`}
              </span>
              <ChevronUpIcon
                className={cn(
                  'size-3.5 text-muted-foreground transition-transform duration-150',
                  open && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
          }
        />
        <TooltipContent side="top">
          Hover pratinjau perubahan, klik baris untuk lompat, atau expand ke sidebar kanan.
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
