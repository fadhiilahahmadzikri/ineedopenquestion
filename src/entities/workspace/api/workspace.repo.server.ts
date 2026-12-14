import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import {
  answers,
  archiveBatches,
  archiveDestinations,
  getDb,
  groqUsageLedger,
  interviews,
  interviewSessions,
  socialLinks,
  sttConnectors,
  tenantSttSettings,
  workspaces,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { WorkspaceBasicInfo, WorkspaceStatus, WorkspaceSummary } from '../index';

const LEGACY_WORKSPACE_ID = 'ws_legacy_default';

export interface SyncedWorkspaceState {
  id: string;
  name: string;
  slug: string | null;
  status: WorkspaceStatus;
  suspendedReason: string | null;
}

/**
 * Ensures the Clerk organization exists in `public.workspaces`.
 * Only an explicitly configured legacy owner (`LEGACY_WORKSPACE_OWNER_EMAILS`) claims
 * seeded legacy records (`ws_legacy_default`) into their Clerk organization; Master Admin does not.
 */
export async function syncWorkspaceAndClaimLegacy(input: {
  orgId: string;
  orgSlug: string | null;
  orgName?: string | null;
  userId: string;
  isLegacyOwner: boolean;
}): Promise<SyncedWorkspaceState> {
  const db = getDb();
  const displayName = input.orgName?.trim() || input.orgSlug?.trim() || 'Workspace Organisasi';

  return db.transaction(async (tx) => {
    const [synced] = await tx
      .insert(workspaces)
      .values({
        id: input.orgId,
        name: displayName,
        slug: input.orgSlug,
        ownerClerkUserId: input.userId,
        isLegacyClaimable: false,
      })
      .onConflictDoUpdate({
        target: workspaces.id,
        set: {
          ...(input.orgSlug ? { slug: input.orgSlug } : {}),
          ...(input.orgName?.trim() ? { name: input.orgName.trim() } : {}),
          updatedAt: new Date(),
        },
      })
      .returning({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        status: workspaces.status,
        suspendedReason: workspaces.suspendedReason,
      });

    if (input.isLegacyOwner && input.orgId !== LEGACY_WORKSPACE_ID) {
      const [legacyWs] = await tx
        .select({ id: workspaces.id, isLegacyClaimable: workspaces.isLegacyClaimable })
        .from(workspaces)
        .where(eq(workspaces.id, LEGACY_WORKSPACE_ID))
        .limit(1);

      if (legacyWs?.isLegacyClaimable) {
        await tx
          .update(interviews)
          .set({ tenantId: input.orgId })
          .where(eq(interviews.tenantId, LEGACY_WORKSPACE_ID));

        await tx
          .update(archiveDestinations)
          .set({ tenantId: input.orgId })
          .where(eq(archiveDestinations.tenantId, LEGACY_WORKSPACE_ID));

        await tx
          .update(archiveBatches)
          .set({ tenantId: input.orgId })
          .where(eq(archiveBatches.tenantId, LEGACY_WORKSPACE_ID));

        await tx
          .update(socialLinks)
          .set({ tenantId: input.orgId })
          .where(eq(socialLinks.tenantId, LEGACY_WORKSPACE_ID));

        await tx
          .update(sttConnectors)
          .set({ tenantId: input.orgId })
          .where(eq(sttConnectors.tenantId, LEGACY_WORKSPACE_ID));

        await tx
          .update(groqUsageLedger)
          .set({ tenantId: input.orgId })
          .where(eq(groqUsageLedger.tenantId, LEGACY_WORKSPACE_ID));

        const [targetSttSettings] = await tx
          .select({ tenantId: tenantSttSettings.tenantId })
          .from(tenantSttSettings)
          .where(eq(tenantSttSettings.tenantId, input.orgId))
          .limit(1);

        if (!targetSttSettings) {
          await tx
            .update(tenantSttSettings)
            .set({ tenantId: input.orgId })
            .where(eq(tenantSttSettings.tenantId, LEGACY_WORKSPACE_ID));
        }

        await tx.delete(workspaces).where(eq(workspaces.id, LEGACY_WORKSPACE_ID));
      }
    }

    return {
      id: synced?.id ?? input.orgId,
      name: synced?.name ?? displayName,
      slug: synced?.slug ?? input.orgSlug,
      status: synced?.status === 'suspended' ? 'suspended' : 'active',
      suspendedReason: synced?.suspendedReason ?? null,
    };
  });
}

export async function getWorkspaceById(
  workspaceId: string,
): Promise<SyncedWorkspaceState | null> {
  const db = getDb();
  const [row] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      status: workspaces.status,
      suspendedReason: workspaces.suspendedReason,
    })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status === 'suspended' ? 'suspended' : 'active',
    suspendedReason: row.suspendedReason,
  };
}

export async function listWorkspacesBasic(): Promise<WorkspaceBasicInfo[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      status: workspaces.status,
    })
    .from(workspaces)
    .orderBy(asc(workspaces.name), asc(workspaces.createdAt));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status === 'suspended' ? 'suspended' : 'active',
  }));
}

export async function listWorkspacesWithStats(): Promise<WorkspaceSummary[]> {
  const db = getDb();
  const [wsRows, interviewStats, sessionStats, webhookStats, audioByteStats, selfieByteStats] =
    await Promise.all([
      db.select().from(workspaces).orderBy(desc(workspaces.createdAt)),
      db
        .select({
          tenantId: interviews.tenantId,
          count: sql<number>`count(*)::int`,
        })
        .from(interviews)
        .groupBy(interviews.tenantId),
      db
        .select({
          tenantId: interviews.tenantId,
          sessionCount: sql<number>`count(*)::int`,
          completedCount: sql<number>`count(*) filter (where ${interviewSessions.status} = 'completed')::int`,
        })
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .groupBy(interviews.tenantId),
      db
        .select({
          tenantId: archiveDestinations.tenantId,
          count: sql<number>`count(*)::int`,
        })
        .from(archiveDestinations)
        .groupBy(archiveDestinations.tenantId),
      db
        .select({
          tenantId: interviews.tenantId,
          bytes: sql<number>`coalesce(sum(${answers.audioSizeBytes}), 0)::bigint`,
        })
        .from(answers)
        .innerJoin(interviewSessions, eq(answers.sessionId, interviewSessions.id))
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .groupBy(interviews.tenantId),
      db
        .select({
          tenantId: interviews.tenantId,
          bytes: sql<number>`coalesce(sum(${interviewSessions.selfieSizeBytes}), 0)::bigint`,
        })
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .groupBy(interviews.tenantId),
    ]);

  const interviewsByTenant = new Map(interviewStats.map((r) => [r.tenantId, r.count]));
  const sessionsByTenant = new Map(sessionStats.map((r) => [r.tenantId, r]));
  const webhooksByTenant = new Map(webhookStats.map((r) => [r.tenantId, r.count]));
  const audioBytesByTenant = new Map(audioByteStats.map((r) => [r.tenantId, Number(r.bytes ?? 0)]));
  const selfieBytesByTenant = new Map(
    selfieByteStats.map((r) => [r.tenantId, Number(r.bytes ?? 0)]),
  );

  return wsRows.map((ws) => {
    const sess = sessionsByTenant.get(ws.id);
    const mediaBytes =
      (audioBytesByTenant.get(ws.id) ?? 0) + (selfieBytesByTenant.get(ws.id) ?? 0);
    return {
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      ownerClerkUserId: ws.ownerClerkUserId,
      isLegacyClaimable: ws.isLegacyClaimable,
      status: ws.status === 'suspended' ? 'suspended' : 'active',
      suspendedAt: ws.suspendedAt ? ws.suspendedAt.toISOString() : null,
      suspendedReason: ws.suspendedReason,
      createdAt: ws.createdAt.toISOString(),
      updatedAt: ws.updatedAt.toISOString(),
      interviewCount: interviewsByTenant.get(ws.id) ?? 0,
      sessionCount: sess?.sessionCount ?? 0,
      completedSessionCount: sess?.completedCount ?? 0,
      webhookCount: webhooksByTenant.get(ws.id) ?? 0,
      mediaBytes,
    };
  });
}

export async function updateWorkspaceStatusTx(input: {
  tenantId: string;
  status: WorkspaceStatus;
  reason?: string | null;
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
  const db = getDb();
  const trimmedReason = input.reason?.trim() || null;
  const now = new Date();

  const [updated] = await db
    .update(workspaces)
    .set(
      input.status === 'suspended'
        ? {
            status: 'suspended',
            suspendedAt: now,
            suspendedReason: trimmedReason,
            suspendedByClerkUserId: input.actorUserId,
            updatedAt: now,
          }
        : {
            status: 'active',
            suspendedAt: null,
            suspendedReason: null,
            suspendedByClerkUserId: null,
            updatedAt: now,
          },
    )
    .where(eq(workspaces.id, input.tenantId))
    .returning({
      id: workspaces.id,
      status: workspaces.status,
      suspendedAt: workspaces.suspendedAt,
      suspendedReason: workspaces.suspendedReason,
    });

  if (!updated) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Workspace tenant tidak ditemukan.', 404));
  }

  return ok({
    id: updated.id,
    status: updated.status === 'suspended' ? 'suspended' : 'active',
    suspendedAt: updated.suspendedAt ? updated.suspendedAt.toISOString() : null,
    suspendedReason: updated.suspendedReason,
  });
}
