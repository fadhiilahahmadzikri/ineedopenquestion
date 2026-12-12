'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUILDER_SEARCH_CONFIG } from '@/shared/config';
import type { InterviewBuilderDraft } from './builder';
import {
  buildInterviewBuilderSearchIndex,
  filterBuilderSearchItems,
  type BuilderSearchItem,
} from './builder-search';
import type { SelectableWebhookDestination } from '../ui/InterviewDestinationsSection';
import type { BuilderSectionTab } from '../ui/InterviewStepperTabs';

export type BuilderSearchTabFilter = 'all' | BuilderSectionTab;

interface UseBuilderSearchOptions {
  draft: InterviewBuilderDraft;
  availableDestinations: readonly SelectableWebhookDestination[];
  linkedDestIds: readonly string[];
  autoMinutes: number;
  isCompactBuilder: boolean;
  onSwitchTab: (tab: BuilderSectionTab) => void;
  onRevealQuestion?: (questionId: string) => void;
}

export interface BuilderSearchController {
  open: boolean;
  query: string;
  tabFilter: BuilderSearchTabFilter;
  totalCount: number;
  results: BuilderSearchItem[];
  highlightedAnchorId: string | null;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
  setQuery: (next: string) => void;
  setTabFilter: (next: BuilderSearchTabFilter) => void;
  selectItem: (item: BuilderSearchItem) => void;
  jumpToAnchor: (tab: BuilderSectionTab, anchorId: string, questionId?: string) => void;
}

function findVisibleSearchTarget(anchorId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = document.querySelectorAll<HTMLElement>('[data-search-target]');
  for (const el of candidates) {
    if (el.getAttribute('data-search-target') !== anchorId) continue;
    if (el.hasAttribute('hidden') || el.closest('[hidden]') !== null) continue;
    return el;
  }
  return null;
}

/**
 * Provides an indexed client-side search engine across all tabs of InterviewBuilderForm,
 * cross-tab navigation, smooth auto-scroll, and temporary shimmer highlighting.
 */
export function useBuilderSearch({
  draft,
  availableDestinations,
  linkedDestIds,
  autoMinutes,
  isCompactBuilder,
  onSwitchTab,
  onRevealQuestion,
}: UseBuilderSearchOptions): BuilderSearchController {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tabFilter, setTabFilter] = useState<BuilderSearchTabFilter>('all');
  const [highlightedAnchorId, setHighlightedAnchorId] = useState<string | null>(null);
  const [pendingJump, setPendingJump] = useState<{ anchorId: string; nonce: number } | null>(null);

  const highlightTimerRef = useRef<number | null>(null);

  const indexedItems = useMemo(
    () =>
      buildInterviewBuilderSearchIndex({
        draft,
        availableDestinations,
        linkedDestIds,
        autoMinutes,
      }),
    [draft, availableDestinations, linkedDestIds, autoMinutes],
  );

  const scopedItems = useMemo(
    () => (tabFilter === 'all' ? indexedItems : indexedItems.filter((item) => item.tab === tabFilter)),
    [indexedItems, tabFilter],
  );

  const results = useMemo(() => filterBuilderSearchItems(scopedItems, query), [scopedItems, query]);

  const clearHighlightTimer = useCallback(() => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearHighlightTimer, [clearHighlightTimer]);

  useEffect(() => {
    if (!pendingJump) return;

    let cancelled = false;
    let rafId = 0;
    let attempt = 0;
    const { anchorId } = pendingJump;

    const tryFocusTarget = () => {
      if (cancelled) return;
      const target = findVisibleSearchTarget(anchorId);
      if (target) {
        if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setHighlightedAnchorId(anchorId);
        clearHighlightTimer();
        highlightTimerRef.current = window.setTimeout(() => {
          highlightTimerRef.current = null;
          setHighlightedAnchorId((curr) => (curr === anchorId ? null : curr));
        }, BUILDER_SEARCH_CONFIG.JUMP_HIGHLIGHT_DURATION_MS);
        return;
      }

      attempt += 1;
      if (attempt < BUILDER_SEARCH_CONFIG.MAX_SCROLL_ATTEMPTS) {
        rafId = requestAnimationFrame(tryFocusTarget);
      }
    };

    rafId = requestAnimationFrame(tryFocusTarget);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [clearHighlightTimer, pendingJump]);

  const openSearch = useCallback(() => setOpen(true), []);
  const closeSearch = useCallback(() => setOpen(false), []);
  const toggleSearch = useCallback(() => setOpen((prev) => !prev), []);

  const jumpToAnchor = useCallback(
    (tab: BuilderSectionTab, anchorId: string, questionId?: string) => {
      onSwitchTab(tab);
      if (questionId) {
        onRevealQuestion?.(questionId);
      }
      setPendingJump((prev) => ({ anchorId, nonce: (prev?.nonce ?? 0) + 1 }));
    },
    [onRevealQuestion, onSwitchTab],
  );

  const selectItem = useCallback(
    (item: BuilderSearchItem) => {
      jumpToAnchor(item.tab, item.anchorId, item.questionId);
      if (isCompactBuilder) {
        setOpen(false);
      }
    },
    [isCompactBuilder, jumpToAnchor],
  );

  return {
    open,
    query,
    tabFilter,
    totalCount: scopedItems.length,
    results,
    highlightedAnchorId,
    openSearch,
    closeSearch,
    toggleSearch,
    setQuery,
    setTabFilter,
    selectItem,
    jumpToAnchor,
  };
}
