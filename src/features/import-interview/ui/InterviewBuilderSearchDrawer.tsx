'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowRightIcon,
  SearchIcon,
  SearchXIcon,
  SlidersHorizontalIcon,
  Volume2Icon,
  WebhookIcon,
  XIcon,
} from 'lucide-react';
import { APP_HOTKEYS, useHotkey } from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { HotkeysScopeGate } from '@/shared/ui/app-hotkeys-provider';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import { Input } from '@/shared/ui/input';
import { ShortcutHint } from '@/shared/ui/shortcut-hint';
import type { BuilderSearchItem } from '../model/builder-search';
import type { BuilderSearchController, BuilderSearchTabFilter } from '../model/use-builder-search';

const TAB_FILTER_CHIPS: ReadonlyArray<{ value: BuilderSearchTabFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'questions', label: 'Pertanyaan' },
  { value: 'general', label: 'Umum' },
  { value: 'advanced', label: 'Lanjutan' },
  { value: 'destinations', label: 'Backup' },
];

interface InterviewBuilderSearchTriggerProps {
  onOpen: () => void;
  open?: boolean;
  compact?: boolean;
  className?: string;
}

export function InterviewBuilderSearchTrigger({
  onOpen,
  open = false,
  compact = false,
  className,
}: InterviewBuilderSearchTriggerProps) {
  return (
    <Button
      type="button"
      data-slot="builder-search-trigger"
      variant="outline"
      size="sm"
      aria-expanded={open}
      aria-label="Cari pertanyaan atau pengaturan formulir"
      onClick={onOpen}
      className={cn(
        'h-10 max-md:h-11 min-w-0 flex-1 justify-between gap-1.5 font-normal text-muted-foreground hover:text-foreground',
        compact ? 'px-2.5' : 'px-3',
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <SearchIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate text-xs">
          {compact ? 'Cari...' : 'Cari pertanyaan, bagian...'}
        </span>
      </span>
      <ShortcutHint hotkey={APP_HOTKEYS['builder.search']} className="hidden shrink-0 sm:inline-flex" />
    </Button>
  );
}

function BuilderSearchHotkeyListener({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  useHotkey(APP_HOTKEYS['builder.search'], () => onToggle(), {
    enabled,
    preventDefault: true,
  });
  return null;
}

function SearchResultLeadingMarker({ item }: { item: BuilderSearchItem }) {
  if (item.kind === 'question' && item.orderNumber !== undefined) {
    return (
      <span
        className={cn(
          'mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ring-1',
          item.disabled
            ? 'bg-muted text-muted-foreground ring-border/70'
            : item.badgeLabel === 'Pilihan'
              ? 'bg-amber-500/15 text-amber-800 ring-amber-500/35 dark:text-amber-300 dark:ring-amber-400/30'
              : 'bg-sky-500/15 text-sky-800 ring-sky-500/35 dark:text-sky-300 dark:ring-sky-400/30',
        )}
      >
        {item.orderNumber}
      </span>
    );
  }

  return (
    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-muted/70 text-muted-foreground ring-1 ring-border/70">
      {item.kind === 'destination' ? (
        <WebhookIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
      )}
    </span>
  );
}

interface InterviewBuilderSearchDrawerProps {
  search: BuilderSearchController;
  hotkeyEnabled: boolean;
}

/**
 * Bottom-right bottom-up non-blocking Search Drawer for the non-flowchart Interview Builder.
 * Evaluates a pre-indexed client index across all tabs and smoothly jumps + shimmers targets.
 */
export function InterviewBuilderSearchDrawer({
  search,
  hotkeyEnabled,
}: InterviewBuilderSearchDrawerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [activeIndex, setActiveIndex] = useState(0);

  const clampedIndex =
    search.results.length > 0 ? Math.min(activeIndex, search.results.length - 1) : -1;

  useEffect(() => {
    if (!search.open) return;
    const rafId = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(rafId);
  }, [search.open]);

  useEffect(() => {
    if (!search.open || clampedIndex < 0) return;
    const activeItem = search.results[clampedIndex];
    if (!activeItem) return;
    const el = itemRefs.current[activeItem.id];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [clampedIndex, search.open, search.results]);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (search.results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((clampedIndex + 1) % search.results.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(clampedIndex <= 0 ? search.results.length - 1 : clampedIndex - 1);
      return;
    }

    if (event.key === 'Enter') {
      const target = search.results[clampedIndex] ?? search.results[0];
      if (!target) return;
      event.preventDefault();
      search.selectItem(target);
    }
  };

  return (
    <>
      <HotkeysScopeGate scope="builder-workspace" exclusive={false} enabled={hotkeyEnabled}>
        <BuilderSearchHotkeyListener enabled={hotkeyEnabled} onToggle={search.toggleSearch} />
      </HotkeysScopeGate>

      <FloatingDrawer
        open={search.open}
        onClose={search.closeSearch}
        direction="bottom"
        anchor="bottom-right"
        edgeStyle="flush"
        dismissOnOutsideClick
        ignoreOutsideSelector='[data-slot="builder-search-trigger"]'
        showHandle
        title="Pencarian Formulir"
        className="w-[min(22.5rem,calc(100%-1.5rem))] lg:right-5 max-lg:inset-x-0 max-lg:mx-auto max-lg:bottom-20 max-lg:rounded-b-2xl max-lg:border-b max-lg:pb-1.5"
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
              value={search.query}
              onChange={(event) => {
                setActiveIndex(0);
                search.setQuery(event.target.value);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder="Ketik judul, #nomor, ID, atau kata kunci..."
              aria-label="Cari di seluruh formulir wawancara"
              className="h-9 pr-8 pl-9 text-xs"
            />
            {search.query ? (
              <button
                type="button"
                onClick={() => {
                  setActiveIndex(0);
                  search.setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Reset kata kunci pencarian"
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="tablist"
            aria-label="Filter bagian pencarian"
            className="flex flex-wrap items-center gap-1"
          >
            {TAB_FILTER_CHIPS.map((chip) => {
              const selected = search.tabFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveIndex(0);
                    search.setTabFilter(chip.value);
                  }}
                  className={cn(
                    'cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {search.results.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 bg-muted/20 px-4 py-5 text-center">
              <SearchXIcon className="size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-xs font-medium text-foreground">
                Tidak ada hasil untuk &ldquo;{search.query.trim()}&rdquo;.
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setActiveIndex(0);
                  search.setQuery('');
                  search.setTabFilter('all');
                  inputRef.current?.focus();
                }}
              >
                Reset Pencarian
              </Button>
            </div>
          ) : (
            <div
              role="listbox"
              aria-label="Hasil pencarian terindeks formulir"
              className="max-h-[40dvh] space-y-1 overflow-y-auto pr-0.5"
            >
              {search.results.map((item, idx) => {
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
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => search.selectItem(item)}
                    className={cn(
                      'flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      isActive
                        ? 'border-sky-500/45 bg-sky-500/10 text-foreground'
                        : 'border-border/55 bg-background/70 hover:bg-muted/75',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                      <SearchResultLeadingMarker item={item} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                          <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-normal">
                            {item.tabLabel}
                          </Badge>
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
                          ) : null}
                        </div>
                        <p className="truncate text-[10px] text-muted-foreground">{item.subtitle}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium',
                        isActive
                          ? 'bg-sky-500/20 text-sky-800 dark:text-sky-300'
                          : 'text-muted-foreground opacity-70',
                      )}
                    >
                      <span>Lompat</span>
                      <ArrowRightIcon className="size-3" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div
            data-slot="builder-search-footer"
            className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground"
          >
            <span className="tabular-nums">
              {search.query.trim()
                ? `${search.results.length} hasil dari ${search.totalCount} indeks`
                : `${search.totalCount} item terindeks`}
            </span>
            <span className="hidden sm:inline">Enter / klik untuk lompat</span>
          </div>
        </div>
      </FloatingDrawer>
    </>
  );
}
