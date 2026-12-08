'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { REVIEW_POLL_INTERVAL_MS } from '@/shared/config';
import { fetchSessionAnswersClient } from '../api/sessions.client';
import type { SessionAnswersResponse } from '../model/types';

export function useSessionAnswersQuery(
  sessionId: string,
  query: string,
  initialQuery: string,
  initialData: SessionAnswersResponse,
) {
  const normalizedQuery = query.trim();
  const normalizedInitial = initialQuery.trim();

  return useQuery({
    queryKey: ['admin-session-answers', sessionId, normalizedQuery] as const,
    queryFn: ({ signal }) => fetchSessionAnswersClient(sessionId, normalizedQuery, signal),
    initialData: normalizedQuery === normalizedInitial ? initialData : undefined,
    placeholderData: keepPreviousData,
    refetchInterval: (q) =>
      q.state.data?.items.some((item) => item.transcriptStatus === 'pending')
        ? REVIEW_POLL_INTERVAL_MS
        : false,
  });
}
