'use client';

import { useMemo, useState } from 'react';
import { PanelRightCloseIcon, PanelRightOpenIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceSidebar } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import { HorizontalScrollStrip } from '@/shared/ui/horizontal-scroll-strip';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { FlowchartDiffResult, FlowchartHistoryActionMeta } from '../model/flowchart-diff';
import type { FlowchartHistoryEntry } from '../model/use-flowchart-history';

export type HistoryFilterGroup = 'all' | 'layout_move' | 'question_edge' | 'style';

const FILTER_OPTIONS: Array<{ id: HistoryFilterGroup; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'layout_move', label: 'Posisi & Layout' },
  { id: 'question_edge', label: 'Node & Jalur' },
  { id: 'style', label: 'Gaya & Warna' },
];

const KIND_GROUP_LABEL: Record<FlowchartHistoryActionMeta['kind'], string> = {
  move: 'Pergeseran Posisi',
  layout: 'Tata Letak Diagram',
  question: 'Node Pertanyaan',
  edge: 'Koneksi Panah',
  style: 'Warna & Gaya Garis',
  workspace: 'Workspace Dasar',
};

function matchesHistoryFilter(
  kind: FlowchartHistoryActionMeta['kind'],
  filter: HistoryFilterGroup,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'layout_move') return kind === 'move' || kind === 'layout';
  if (filter === 'question_edge') {
    return kind === 'question' || kind === 'edge' || kind === 'workspace';
  }
  return kind === 'style';
}

interface HistoryTimelineItem {
  idx: number;
  entry: FlowchartHistoryEntry;
}

interface HistoryGroupSection {
  groupKey: string;
  label: string;
  kind: FlowchartHistoryActionMeta['kind'];
  items: HistoryTimelineItem[];
}

interface FlowchartHistoryContentProps {
  entries: readonly FlowchartHistoryEntry[];
  activeIndex: number;
  previewIndex: number | null;
  previewDiff: FlowchartDiffResult | null;
  mode: 'popper' | 'sidebar';
  onPreviewHistory: (index: number | null) => void;
  onCommitHistoryJump: (index: number) => void;
  onToggleExpand: () => void;
}

/**
 * Shared filterable & grouped Git-style change timeline rendered inside either the compact
 * bottom popper or the expanded internal Right Bento Sidebar inside the canvas modal.
 */
export function FlowchartHistoryContent({
  entries,
  activeIndex,
  previewIndex,
  previewDiff,
  mode,
  onPreviewHistory,
  onCommitHistoryJump,
  onToggleExpand,
}: FlowchartHistoryContentProps) {
  const [filter, setFilter] = useState<HistoryFilterGroup>('all');
  const [groupedByKind, setGroupedByKind] = useState(true);

  const reversedFiltered = useMemo<HistoryTimelineItem[]>(() => {
    const items: HistoryTimelineItem[] = [];
    for (let idx = entries.length - 1; idx >= 0; idx -= 1) {
      const entry = entries[idx]!;
      if (matchesHistoryFilter(entry.kind, filter)) {
        items.push({ idx, entry });
      }
    }
    return items;
  }, [entries, filter]);

  const sections = useMemo<HistoryGroupSection[]>(() => {
    if (!groupedByKind && mode === 'popper') {
      return [
        {
          groupKey: 'flat',
          label: 'Linimasa',
          kind: 'workspace',
          items: reversedFiltered,
        },
      ];
    }
    const grouped = new Map<string, HistoryGroupSection>();
    for (const item of reversedFiltered) {
      const groupKey =
        mode === 'sidebar'
          ? item.entry.kind
          : `${item.entry.kind}:${grouped.size}`;
      const bucket = grouped.get(groupKey);
      if (bucket) {
        bucket.items.push(item);
      } else {
        grouped.set(groupKey, {
          groupKey,
          label: KIND_GROUP_LABEL[item.entry.kind],
          kind: item.entry.kind,
          items: [item],
        });
      }
    }
    return [...grouped.values()];
  }, [groupedByKind, mode, reversedFiltered]);

  const isSidebar = mode === 'sidebar';

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', isSidebar ? 'p-3' : 'p-2.5')}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="cursor-help text-sm font-semibold tracking-tight text-foreground">
                Riwayat Perubahan ({entries.length - 1})
              </span>
            }
          />
          <TooltipContent side="bottom">
            Arahkan kursor ke baris untuk pratinjau diff; klik untuk lompat ke titik riwayat.
          </TooltipContent>
        </Tooltip>

        <div className="flex items-center gap-1">
          {isSidebar ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant={groupedByKind ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-pressed={groupedByKind}
                    onClick={() => setGroupedByKind((prev) => !prev)}
                    className="h-7 px-2.5 text-xs"
                  >
                    Grup
                  </Button>
                }
              />
              <TooltipContent side="bottom">
                Kelompokkan riwayat berdasarkan kategori aksi.
              </TooltipContent>
            </Tooltip>
          ) : null}

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={onToggleExpand}
                  aria-label={
                    isSidebar
                      ? 'Perkecil sidebar riwayat ke popper'
                      : 'Perluas riwayat ke sidebar kanan'
                  }
                >
                  {isSidebar ? (
                    <PanelRightCloseIcon aria-hidden="true" />
                  ) : (
                    <PanelRightOpenIcon aria-hidden="true" />
                  )}
                </Button>
              }
            />
            <TooltipContent side="left">
              {isSidebar
                ? 'Perkecil ke popper bawah'
                : 'Expand ke sidebar kanan untuk filter & grup lebih luas'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      <HorizontalScrollStrip
        activeKey={filter}
        scrollStepPx={140}
        fadeSurface="card"
        showLeftCue
        stripSlotName="history-filter-scroll-strip"
        leftCueAriaLabel="Geser filter kategori ke kiri"
        rightCueAriaLabel="Geser filter kategori ke kanan"
        dependencies={[FILTER_OPTIONS.length, mode]}
        className="mb-2.5"
      >
        <div
          role="group"
          aria-label="Filter kategori riwayat"
          className="flex w-max min-w-full flex-nowrap items-center gap-1.5 py-0.5"
        >
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              className={cn(
                'h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors',
                filter === opt.id
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'bg-surface-tray text-muted-foreground hover:bg-muted/80 hover:text-foreground',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </HorizontalScrollStrip>

      <div
        onMouseLeave={() => onPreviewHistory(null)}
        className={cn(
          'no-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5',
          isSidebar ? 'max-h-full' : 'max-h-56',
        )}
      >
        {reversedFiltered.length === 0 ? (
          <p className="py-5 text-center text-xs text-muted-foreground">
            Tidak ada aksi di kategori ini.
          </p>
        ) : (
          sections.map((section) => (
            <div key={section.groupKey} className="space-y-1">
              {isSidebar && groupedByKind ? (
                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {section.label}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                    {section.items.length}
                  </span>
                </div>
              ) : null}

              {section.items.map(({ idx, entry }) => {
                const isCurrent = idx === activeIndex;
                const isPreview = idx === previewIndex;
                const isFuture = idx > activeIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => onPreviewHistory(idx)}
                    onFocus={() => onPreviewHistory(idx)}
                    onClick={() => onCommitHistoryJump(idx)}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isPreview
                        ? 'bg-sky-500/15 font-medium text-foreground ring-1 ring-sky-500/45'
                        : isCurrent
                          ? 'bg-primary/14 font-medium text-foreground ring-1 ring-primary/35'
                          : isFuture
                            ? 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                            : 'text-foreground hover:bg-muted/70',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex min-w-7 shrink-0 items-center justify-center rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                        #{idx}
                      </span>
                      <span className="truncate">{entry.actionLabel}</span>
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                      {isPreview
                        ? 'Pratinjau'
                        : isCurrent
                          ? 'Aktif'
                          : isFuture
                            ? 'Redo'
                            : 'Undo'}
                    </span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Fixed-height preview bar prevents row height shifting and hover flicker under the cursor. */}
      <div
        aria-live="polite"
        className="mt-2 flex h-7 shrink-0 items-center rounded-lg bg-muted/65 px-2.5 text-[11px] font-medium text-foreground ring-1 ring-border/60"
      >
        <span className="truncate">
          {previewDiff && previewDiff.changeSummary.length > 0
            ? previewDiff.changeSummary.slice(0, 2).join(' · ')
            : 'Arahkan ke baris untuk pratinjau'}
        </span>
      </div>
    </div>
  );
}

interface FlowchartHistorySidebarProps {
  open: boolean;
  entries: readonly FlowchartHistoryEntry[];
  activeIndex: number;
  previewIndex: number | null;
  previewDiff: FlowchartDiffResult | null;
  disabled?: boolean;
  onPreviewHistory: (index: number | null) => void;
  onCommitHistoryJump: (index: number) => void;
  onCollapseToPopper: () => void;
}

/**
 * Expanded internal Right Bento Sidebar displaying grouped and filterable change history.
 */
export function FlowchartHistorySidebar({
  open,
  entries,
  activeIndex,
  previewIndex,
  previewDiff,
  disabled = false,
  onPreviewHistory,
  onCommitHistoryJump,
  onCollapseToPopper,
}: FlowchartHistorySidebarProps) {
  return (
    <BentoWorkspaceSidebar
      open={open && !disabled}
      side="right"
      widthClassName="md:w-80"
      aria-label="Sidebar riwayat perubahan flowchart"
      onMouseLeave={() => onPreviewHistory(null)}
    >
      <FlowchartHistoryContent
        entries={entries}
        activeIndex={activeIndex}
        previewIndex={previewIndex}
        previewDiff={previewDiff}
        mode="sidebar"
        onPreviewHistory={onPreviewHistory}
        onCommitHistoryJump={onCommitHistoryJump}
        onToggleExpand={onCollapseToPopper}
      />
    </BentoWorkspaceSidebar>
  );
}
