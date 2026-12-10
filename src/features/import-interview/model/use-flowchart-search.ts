'use client';

import { useCallback, useMemo, useState } from 'react';
import type { InterviewBuilderDraft } from './builder';
import {
  filterFlowchartSearchResults,
  indexFlowchartQuestions,
  type FlowchartSearchResultItem,
} from './flowchart-search';
import type { FlowchartNode } from './interview-flowchart';

interface UseFlowchartSearchOptions {
  draft: InterviewBuilderDraft;
  targetNodes: readonly FlowchartNode[];
  locked: boolean;
  clearMenus: () => void;
  selectQuestionIds: (ids: readonly string[]) => void;
  onFocusNode: (nodeId: string) => void;
}

export interface FlowchartSearchController {
  open: boolean;
  query: string;
  totalCount: number;
  results: FlowchartSearchResultItem[];
  previewNodeId: string | null;
  highlightedNodeIds: ReadonlySet<string> | null;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
  setQuery: (next: string) => void;
  setPreviewNodeId: (nodeId: string | null) => void;
  confirmResult: (questionId: string) => void;
}

/**
 * Manages the Flowchart Search Topper lifecycle, indexed results, live canvas highlight
 * candidates, and pan-to-center navigation when the user confirms a question item.
 */
export function useFlowchartSearch({
  draft,
  targetNodes,
  locked,
  clearMenus,
  selectQuestionIds,
  onFocusNode,
}: UseFlowchartSearchOptions): FlowchartSearchController {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [previewNodeId, setPreviewNodeId] = useState<string | null>(null);

  const indexedQuestions = useMemo(
    () => indexFlowchartQuestions(draft, targetNodes),
    [draft, targetNodes],
  );
  const results = useMemo(
    () => filterFlowchartSearchResults(indexedQuestions, query),
    [indexedQuestions, query],
  );

  const highlightedNodeIds = useMemo<ReadonlySet<string> | null>(() => {
    if (!open || locked) return null;
    if (previewNodeId && indexedQuestions.some((item) => item.id === previewNodeId)) {
      return new Set([previewNodeId]);
    }
    if (!query.trim()) return null;
    return new Set(results.map((item) => item.id));
  }, [indexedQuestions, locked, open, previewNodeId, query, results]);

  const openSearch = useCallback(() => {
    if (locked) return;
    clearMenus();
    setPreviewNodeId(null);
    setOpen(true);
  }, [clearMenus, locked]);

  const closeSearch = useCallback(() => {
    setOpen(false);
    setPreviewNodeId(null);
  }, []);

  const toggleSearch = useCallback(() => {
    if (open) {
      closeSearch();
      return;
    }
    openSearch();
  }, [closeSearch, open, openSearch]);

  const handleSetQuery = useCallback((next: string) => {
    setQuery(next);
    setPreviewNodeId(null);
  }, []);

  const confirmResult = useCallback(
    (questionId: string) => {
      clearMenus();
      setOpen(false);
      setPreviewNodeId(null);
      selectQuestionIds([questionId]);
      requestAnimationFrame(() => {
        onFocusNode(questionId);
      });
    },
    [clearMenus, onFocusNode, selectQuestionIds],
  );

  return {
    open,
    query,
    totalCount: indexedQuestions.length,
    results,
    previewNodeId,
    highlightedNodeIds,
    openSearch,
    closeSearch,
    toggleSearch,
    setQuery: handleSetQuery,
    setPreviewNodeId,
    confirmResult,
  };
}
