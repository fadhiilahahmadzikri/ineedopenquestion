'use client';

import { useState } from 'react';
import { ChevronUpIcon, GitCommitHorizontalIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { FlowchartDiffResult } from '../model/flowchart-diff';
import type { FlowchartHistoryEntry } from '../model/use-flowchart-history';

interface FlowchartHistoryDockProps {
  entries: readonly FlowchartHistoryEntry[];
  activeIndex: number;
  previewIndex: number | null;
  unsavedActionCount: number;
  previewDiff: FlowchartDiffResult | null;
  disabled?: boolean;
  onPreviewHistory: (index: number | null) => void;
  onCommitHistoryJump: (index: number) => void;
}

/**
 * Centered bottom toolbar indicator displaying exact unsaved action count and revealing
 * an interactive Git-style history timeline on hover/focus with live state preview.
 */
export function FlowchartHistoryDock({
  entries,
  activeIndex,
  previewIndex,
  unsavedActionCount,
  previewDiff,
  disabled = false,
  onPreviewHistory,
  onCommitHistoryJump,
}: FlowchartHistoryDockProps) {
  const [open, setOpen] = useState(false);

  const hasHistoryTimeline = entries.length > 1;
  if (!hasHistoryTimeline && unsavedActionCount <= 0) {
    return null;
  }

  const orderedIndices = Array.from({ length: entries.length }, (_, idx) => entries.length - 1 - idx);

  const handleCloseDock = () => {
    setOpen(false);
    onPreviewHistory(null);
  };

  return (
    <div
      data-slot="flowchart-history-dock"
      onMouseEnter={() => {
        if (!disabled) setOpen(true);
      }}
      onMouseLeave={handleCloseDock}
      className="oq-bottom-toolbar-slide-up absolute inset-x-0 bottom-3 z-20 mx-auto w-fit max-w-[calc(100%-1.5rem)]"
    >
      {open && !disabled ? (
        <div className="pb-2">
          <div
            role="region"
            aria-label="Linimasa perubahan flowchart"
            className="w-72 rounded-2xl bg-surface-tray/96 p-1.5 ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-sm dark:ring-white/[0.08]"
          >
            <div className="rounded-xl bg-card p-2.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-foreground">
                  Riwayat Perubahan
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Hover pratinjau, klik terapkan
                </span>
              </div>

              {previewDiff && previewDiff.changeSummary.length > 0 ? (
                <div className="mb-2 rounded-lg bg-amber-500/12 px-2 py-1 text-[10px] font-medium text-amber-800 ring-1 ring-amber-500/35 dark:text-amber-300 dark:ring-amber-400/30">
                  {previewDiff.changeSummary.slice(0, 2).join(' · ')}
                </div>
              ) : null}

              <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
                {orderedIndices.map((idx) => {
                  const entry = entries[idx]!;
                  const isCurrent = idx === activeIndex;
                  const isPreview = idx === previewIndex;
                  const isFuture = idx > activeIndex;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onMouseEnter={() => onPreviewHistory(idx)}
                      onFocus={() => onPreviewHistory(idx)}
                      onClick={() => {
                        onCommitHistoryJump(idx);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isPreview
                          ? 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/50 dark:text-amber-200 dark:ring-amber-400/45'
                          : isCurrent
                            ? 'bg-primary/14 font-medium text-foreground ring-1 ring-primary/35'
                            : isFuture
                              ? 'text-muted-foreground/75 hover:bg-muted/60 hover:text-foreground'
                              : 'text-foreground/90 hover:bg-muted/70',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="inline-flex min-w-6 shrink-0 items-center justify-center rounded bg-muted px-1 py-0.5 font-mono text-[9px] font-semibold text-muted-foreground">
                          #{idx}
                        </span>
                        <span className="truncate">{entry.actionLabel}</span>
                      </span>
                      <span className="shrink-0 text-[9px] font-medium text-muted-foreground">
                        {isPreview ? 'Pratinjau' : isCurrent ? 'Aktif' : isFuture ? 'Redo' : 'Undo'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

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
        className={cn(
          'mx-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-surface-tray/95 px-3 text-xs font-medium ring-1 shadow-[var(--shadow-clerk-tray)] backdrop-blur-sm transition-colors',
          unsavedActionCount > 0
            ? 'text-amber-800 ring-amber-500/40 hover:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-400/35'
            : 'text-muted-foreground ring-border/80 hover:text-foreground',
        )}
      >
        <GitCommitHorizontalIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">
          {unsavedActionCount > 0
            ? `${unsavedActionCount} belum disimpan`
            : `Riwayat (${entries.length - 1})`}
        </span>
        <ChevronUpIcon
          className={cn('size-3.5 transition-transform duration-150', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
