import { z } from 'zod';
import type { WorkspaceStatus, WorkspaceSummary } from '@/entities/workspace';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';

const workspaceSummarySchema: z.ZodType<WorkspaceSummary> = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().nullable(),
  ownerClerkUserId: z.string(),
  isLegacyClaimable: z.boolean(),
  status: z.enum(['active', 'suspended']),
  suspendedAt: z.string().nullable(),
  suspendedReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  interviewCount: z.number(),
  sessionCount: z.number(),
  completedSessionCount: z.number(),
  webhookCount: z.number(),
  mediaBytes: z.number(),
});

const listResponseSchema = z.object({
  items: z.array(workspaceSummarySchema),
});

const statusUpdateResponseSchema = z.object({
  id: z.string(),
  status: z.enum(['active', 'suspended']),
  suspendedAt: z.string().nullable(),
  suspendedReason: z.string().nullable(),
});

export async function fetchTenantsOverviewClient(): Promise<WorkspaceSummary[]> {
  const res = await fetchJson(API_ROUTES.ADMIN_TENANTS, listResponseSchema, { method: 'GET' });
  return res.items;
}

export async function updateTenantStatusClient(input: {
  tenantId: string;
  status: WorkspaceStatus;
  reason?: string;
}) {
  return fetchJson(API_ROUTES.ADMIN_TENANT_STATUS(input.tenantId), statusUpdateResponseSchema, {
    method: 'PATCH',
    body: JSON.stringify({
      status: input.status,
      ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
    }),
  });
}
