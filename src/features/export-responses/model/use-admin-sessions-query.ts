'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchAdminSessionsClient } from '../api/sessions.client';
import type { AdminSessionListResponse, AdminSessionsQueryParams } from '../model/types';

function normalizeParams(params: AdminSessionsQueryParams) {
  return {
    tenantId: params.tenantId?.trim() ?? '',
    interviewId: params.interviewId?.trim() ?? '',
    status: params.status?.trim() ?? '',
    query: params.query?.trim() ?? '',
    dateFrom: params.dateFrom?.trim() ?? '',
    dateTo: params.dateTo?.trim() ?? '',
    page: Math.max(1, params.page ?? 1),
  };
}

export function useAdminSessionsQuery(
  params: AdminSessionsQueryParams,
  initialParams: AdminSessionsQueryParams,
  initialData: AdminSessionListResponse,
) {
  const current = normalizeParams(params);
  const initial = normalizeParams(initialParams);
  const matchesInitial =
    current.tenantId === initial.tenantId &&
    current.interviewId === initial.interviewId &&
    current.status === initial.status &&
    current.query === initial.query &&
    current.dateFrom === initial.dateFrom &&
    current.dateTo === initial.dateTo &&
    current.page === initial.page;

  return useQuery({
    queryKey: ['admin-sessions', current] as const,
    queryFn: ({ signal }) => fetchAdminSessionsClient(current, signal),
    initialData: matchesInitial ? initialData : undefined,
    placeholderData: keepPreviousData,
  });
}
