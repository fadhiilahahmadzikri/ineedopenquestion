'use client';

import { useContext, useEffect, useMemo, useRef } from 'react';
import { QueryClientContext, useQuery } from '@tanstack/react-query';
import { COUNTER_BADGE_LIMITS } from '@/shared/config';
import { formatCounterBadge } from '@/shared/lib/utils';
import {
  fetchArchivedInterviewsCountClient,
  type ArchivedInterviewsCountResponse,
} from '../api/interview.client';

export const archivedInterviewsCountQueryKeys = {
  all: ['admin-interviews', 'archived-count'] as const,
  scope: (tenantId?: string) =>
    ['admin-interviews', 'archived-count', tenantId?.trim() || 'all'] as const,
};

interface UseArchivedInterviewsCountOptions {
  tenantId?: string;
  initialCount?: number;
  enabled?: boolean;
}

export function useArchivedInterviewsCountQuery({
  tenantId,
  initialCount,
  enabled = true,
}: UseArchivedInterviewsCountOptions) {
  const queryClient = useContext(QueryClientContext);
  const normalizedTenantId = tenantId?.trim() || undefined;
  const queryKey = useMemo(
    () => archivedInterviewsCountQueryKeys.scope(normalizedTenantId),
    [normalizedTenantId],
  );
  const initialSummary: ArchivedInterviewsCountResponse | undefined =
    initialCount !== undefined
      ? formatCounterBadge(initialCount, COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT)
      : undefined;
  const prevInitialRef = useRef(initialCount);

  useEffect(() => {
    if (
      initialCount === undefined ||
      !queryClient ||
      prevInitialRef.current === initialCount
    ) {
      return;
    }
    prevInitialRef.current = initialCount;
    queryClient.setQueryData(
      queryKey,
      formatCounterBadge(initialCount, COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT),
    );
  }, [initialCount, queryClient, queryKey]);

  return useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchArchivedInterviewsCountClient(normalizedTenantId, signal),
    initialData: initialSummary,
    enabled,
  });
}
