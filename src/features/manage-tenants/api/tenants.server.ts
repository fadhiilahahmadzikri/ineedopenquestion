import 'server-only';
import type { WorkspaceStatus, WorkspaceSummary } from '@/entities/workspace';
import { listWorkspacesWithStats, updateWorkspaceStatusTx } from '@/entities/workspace/server';
import type { AppError } from '@/shared/lib/errors';
import { ok, type Result } from '@/shared/lib/result';

export async function listTenantsOverviewUseCase(): Promise<WorkspaceSummary[]> {
  return listWorkspacesWithStats();
}

export async function updateTenantStatusUseCase(input: {
  tenantId: string;
  status: WorkspaceStatus;
  reason?: string;
  actorUserId: string;
}): Promise<
  Result<
    {
      id: string;
      status: WorkspaceStatus;
      suspendedAt: string | null;
      suspendedReason: string | null;
    },
    AppError
  >
> {
  const res = await updateWorkspaceStatusTx(input);
  if (!res.ok) return res;
  return ok(res.value);
}
