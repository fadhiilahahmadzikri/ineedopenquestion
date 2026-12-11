import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchArchivedInterviewsCountClientMock = vi.fn();

vi.mock('../api/interview.client', () => ({
  fetchArchivedInterviewsCountClient: (...args: unknown[]) =>
    fetchArchivedInterviewsCountClientMock(...args),
}));

import {
  archivedInterviewsCountQueryKeys,
  useArchivedInterviewsCountQuery,
} from './use-archived-interviews-count-query';

describe('useArchivedInterviewsCountQuery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hydrates from SSR initialCount without extra HTTP request and refetches on invalidation', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () => useArchivedInterviewsCountQuery({ tenantId: 'org_a', initialCount: 2 }),
      { wrapper },
    );

    expect(result.current.data).toEqual({
      count: 2,
      displayCount: '2',
      maxCount: 99,
      isCapped: false,
    });
    expect(fetchArchivedInterviewsCountClientMock).not.toHaveBeenCalled();

    fetchArchivedInterviewsCountClientMock.mockResolvedValueOnce({
      count: 100,
      displayCount: '99+',
      maxCount: 99,
      isCapped: true,
    });

    await act(async () => {
      await client.invalidateQueries({ queryKey: archivedInterviewsCountQueryKeys.all });
    });

    await waitFor(() => {
      expect(fetchArchivedInterviewsCountClientMock).toHaveBeenCalledWith(
        'org_a',
        expect.any(AbortSignal),
      );
      expect(result.current.data?.displayCount).toBe('99+');
    });
  });

  it('updates cached count when RSC refreshes initialCount prop', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: 30_000, retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result, rerender } = renderHook(
      ({ initialCount }: { initialCount: number }) =>
        useArchivedInterviewsCountQuery({ tenantId: 'org_a', initialCount }),
      { wrapper, initialProps: { initialCount: 1 } },
    );

    expect(result.current.data?.count).toBe(1);

    rerender({ initialCount: 5 });

    await waitFor(() => {
      expect(result.current.data?.count).toBe(5);
    });
    expect(fetchArchivedInterviewsCountClientMock).not.toHaveBeenCalled();
  });
});
