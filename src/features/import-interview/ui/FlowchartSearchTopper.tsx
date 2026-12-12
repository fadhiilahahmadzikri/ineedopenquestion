'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CrosshairIcon, SearchIcon, SearchXIcon, Volume2Icon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import { Input } from '@/shared/ui/input';
import type { FlowchartSearchResultItem } from '../model/flowchart-search';

interface FlowchartSearchTopperProps {
  open: boolean;
  query: string;
  totalCount: number;
  results: readonly FlowchartSearchResultItem[];
  onQueryChange: (next: string) => void;
  onPreviewNode: (nodeId: string | null) => void;
  onSelectResult: (questionId: string) => void;
  onClose: () => void;
}

/**
 * Top-down search Topper inside Mode Flowchart that indexes questions live, highlights
 * candidate nodes on the canvas, and centers the selected diagram when confirmed.
 */
export function FlowchartSearchTopper({
  open,
  query,
  totalCount,
  results,
  onQueryChange,
  onPreviewNode,
  onSelectResult,
  onClose,
}: FlowchartSearchTopperProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [activeIndex, setActiveIndex] = useState(0);

  const clampedIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1;

  useEffect(() => {
    if (!open) return;
    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(rafId);
  }, [open]);

  useEffect(() => {
    if (!open || clampedIndex < 0) return;
    const activeItem = results[clampedIndex];
    if (!activeItem) return;
    const el = itemRefs.current[activeItem.id];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [clampedIndex, open, results]);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = (clampedIndex + 1) % results.length;
      setActiveIndex(nextIndex);
      onPreviewNode(results[nextIndex]?.id ?? null);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const nextIndex = clampedIndex <= 0 ? results.length - 1 : clampedIndex - 1;
      setActiveIndex(nextIndex);
      onPreviewNode(results[nextIndex]?.id ?? null);
      return;
    }

    if (event.key === 'Enter') {
      const target = results[clampedIndex] ?? results[0];
      if (!target) return;
      event.preventDefault();
      onSelectResult(target.id);
    }
  };

  return (
    <FloatingDrawer
      open={open}
      onClose={onClose}
      direction="top"
      anchor="top-center"
      edgeStyle="flush"
      contained
      dismissOnOutsideClick
      ignoreOutsideSelector='[data-slot="flowchart-search-trigger"]'
      showHandle
      title="Cari Pertanyaan Diagram"
      className="w-[min(34rem,calc(100%-1.5rem))]"
    >
      <div className="space-y-2.5">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setActiveIndex(0);
              onQueryChange(event.target.value);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari pertanyaan, #nomor, label cabang, atau ID..."
            aria-label="Cari item pertanyaan di flowchart"
            className="h-9 pr-8 pl-9 text-xs"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setActiveIndex(0);
                onQueryChange('');
                inputRef.current?.focus();
              }}
              aria-label="Reset pencarian flowchart"
              className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 bg-muted/20 px-4 py-5 text-center">
            <SearchXIcon className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs font-medium text-foreground">
              Tidak ada pertanyaan yang cocok dengan &ldquo;{query.trim()}&rdquo;.
            </p>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => {
                setActiveIndex(0);
                onQueryChange('');
                inputRef.current?.focus();
              }}
            >
              Reset Pencarian
            </Button>
          </div>
        ) : (
          <div
            role="listbox"
            aria-label="Hasil indeks pertanyaan flowchart"
            onMouseLeave={() => onPreviewNode(null)}
            className="max-h-[38dvh] space-y-1 overflow-y-auto pr-0.5"
          >
            {results.map((item, idx) => {
              const isActive = idx === clampedIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[item.id] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => {
                    setActiveIndex(idx);
                    onPreviewNode(item.id);
                  }}
                  onClick={() => onSelectResult(item.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-start justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    isActive
                      ? 'border-sky-500/45 bg-sky-500/10 text-foreground'
                      : 'border-border/55 bg-background/70 hover:bg-muted/75',
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      className={cn(
                        'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ring-1',
                        item.disabled
                          ? 'bg-muted text-muted-foreground ring-border/70'
                          : item.typeLabel === 'Pilihan'
                            ? 'bg-amber-500/15 text-amber-800 ring-amber-500/35 dark:text-amber-300 dark:ring-amber-400/30'
                            : 'bg-sky-500/15 text-sky-800 ring-sky-500/35 dark:text-sky-300 dark:ring-sky-400/30',
                      )}
                    >
                      {item.orderNumber}
                    </span>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground">
                        {item.promptText}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span className="font-mono">{item.id}</span>
                        <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-normal">
                          {item.typeLabel}
                        </Badge>
                        {item.branchHint ? (
                          <span className="truncate">{item.branchHint}</span>
                        ) : null}
                        {item.hasAudio ? (
                          <span className="inline-flex items-center gap-0.5 text-sky-700 dark:text-sky-400">
                            <Volume2Icon className="size-2.5" aria-hidden="true" />
                            Audio
                          </span>
                        ) : null}
                        {item.disabled ? (
                          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                            Nonaktif
                          </Badge>
                        ) : item.unreachable ? (
                          <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                            Terputus
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <span
                    className={cn(
                      'mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-opacity',
                      isActive
                        ? 'bg-sky-500/20 text-sky-800 opacity-100 dark:text-sky-300'
                        : 'text-muted-foreground opacity-65',
                    )}
                  >
                    <CrosshairIcon className="size-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Tengahkan</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div
          data-slot="flowchart-search-footer"
          className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground"
        >
          <span className="tabular-nums">
            {query.trim()
              ? `Menampilkan ${results.length} dari ${totalCount} pertanyaan`
              : `${totalCount} pertanyaan terindeks`}
          </span>
          <span className="hidden sm:inline">Panah atas/bawah · Enter atau klik untuk tengahkan</span>
        </div>
      </div>
    </FloatingDrawer>
  );
}
