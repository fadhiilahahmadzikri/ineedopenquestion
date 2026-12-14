import 'server-only';
import { cache } from 'react';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import type { TenantPermission, WorkspaceStatus } from '@/entities/workspace';
import { syncWorkspaceAndClaimLegacy } from '@/entities/workspace/server';
import { getPrimaryVerifiedClerkEmail, getVerifiedClerkEmails } from '@/shared/auth';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

import type { PlatformRole } from '../model/roles';

export type { PlatformRole };

export interface AuthenticatedAdmin {
  userId: string;
  email: string | null;
  verifiedEmails: string[];
  tenantId: string;
  tenantName: string;
  orgRole: string | null;
  orgSlug: string | null;
  platformRole: PlatformRole;
  isPlatformAdmin: boolean;
  isMasterAdmin: boolean;
  workspaceStatus: WorkspaceStatus;
  suspendedReason: string | null;
  hasPermission: (permission: TenantPermission) => boolean;
}

function parseAllowlistCsv(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolveIsPlatformAdmin(
  userId: string,
  email: string | null,
  publicMetadata?: Record<string, unknown> | null,
): boolean {
  if (publicMetadata?.platformRole === 'master_admin') {
    return true;
  }
  const allowedIds = parseAllowlistCsv(process.env.PLATFORM_ADMIN_USER_IDS);
  if (allowedIds.has(userId.trim().toLowerCase())) {
    return true;
  }
  const allowedEmails = parseAllowlistCsv(process.env.PLATFORM_ADMIN_EMAILS);
  if (email && allowedEmails.has(email.trim().toLowerCase())) {
    return true;
  }
  return false;
}

export function resolveIsLegacyWorkspaceOwner(email: string | null): boolean {
  if (!email) return false;
  const allowedEmails = parseAllowlistCsv(process.env.LEGACY_WORKSPACE_OWNER_EMAILS);
  return allowedEmails.has(email.trim().toLowerCase());
}

/**
 * Resolves effective tenant filter for admin read queries.
 * - Tenant Admins are unconditionally locked to their own Clerk `orgId`.
 * - Master Admins can inspect a specific `tenantId` or `'all'` (`undefined` = across all tenants).
 */
export function resolveAdminReadTenantScope(
  admin: Pick<AuthenticatedAdmin, 'tenantId' | 'isMasterAdmin'>,
  requestedTenantId?: string | null,
): string | undefined {
  if (!admin.isMasterAdmin) {
    return admin.tenantId;
  }
  const trimmed = requestedTenantId?.trim();
  if (!trimmed || trimmed === 'all') {
    return undefined;
  }
  return trimmed;
}

/**
 * Resolves effective tenant ID for admin write/mutation endpoints targeting one workspace.
 * - Tenant Admins are unconditionally locked to their own Clerk `orgId`.
 * - Master Admins target `requestedTenantId` when explicitly provided (excluding `'all'`),
 *   otherwise default to their own workspace (`admin.tenantId`).
 */
export function resolveAdminWriteTenantId(
  admin: Pick<AuthenticatedAdmin, 'tenantId' | 'isMasterAdmin'>,
  requestedTenantId?: string | null,
): string {
  if (!admin.isMasterAdmin) {
    return admin.tenantId;
  }
  const trimmed = requestedTenantId?.trim();
  if (!trimmed || trimmed === 'all') {
    return admin.tenantId;
  }
  return trimmed;
}

async function resolveOrganizationDisplayName(orgId: string, orgSlug: string | null): Promise<string | null> {
  try {
    const client = await clerkClient();
    const org = await client.organizations.getOrganization({ organizationId: orgId });
    return org.name || orgSlug;
  } catch {
    return orgSlug;
  }
}

/**
 * Verifies the active Clerk session, active B2B organization workspace (`orgId`),
 * RBAC permissions, and active workspace status (`suspended` workspaces are blocked for non-Master Admins).
 */
export const requireAdminServer = cache(
  async (): Promise<Result<AuthenticatedAdmin, AppError>> => {
    const { userId, orgId, orgSlug, orgRole, has } = await auth();

    if (!userId) {
      return err(appError(ERROR_CODES.UNAUTHORIZED, 'Silakan masuk terlebih dahulu.', 401));
    }

    if (!orgId) {
      return err(
        appError(
          ERROR_CODES.FORBIDDEN,
          'Pilih atau buat workspace organisasi terlebih dahulu.',
          403,
        ),
      );
    }

    const user = await currentUser();
    const verifiedEmails = getVerifiedClerkEmails(user);
    const email = getPrimaryVerifiedClerkEmail(user);
    const publicMetadata =
      (user?.publicMetadata as Record<string, unknown> | undefined) ?? null;
    const isMasterAdmin =
      resolveIsPlatformAdmin(userId, email, publicMetadata) ||
      verifiedEmails.some((verified) => resolveIsPlatformAdmin(userId, verified, null));
    const isLegacyOwner = verifiedEmails.some((verified) => resolveIsLegacyWorkspaceOwner(verified));
    const orgName = await resolveOrganizationDisplayName(orgId, orgSlug ?? null);

    const workspace = await syncWorkspaceAndClaimLegacy({
      orgId,
      orgSlug: orgSlug ?? null,
      orgName,
      userId,
      isLegacyOwner,
    });

    if (workspace.status === 'suspended' && !isMasterAdmin) {
      return err(
        appError(
          ERROR_CODES.FORBIDDEN,
          workspace.suspendedReason
            ? `Workspace diblokir sementara: ${workspace.suspendedReason}`
            : 'Workspace organisasi Anda sedang diblokir sementara oleh Master Admin.',
          403,
          { reason: 'workspace_suspended', suspendedReason: workspace.suspendedReason },
        ),
      );
    }

    const hasPermission = (permission: TenantPermission): boolean => {
      if (isMasterAdmin) return true;
      if (typeof has === 'function') {
        if (has({ permission })) return true;
      }
      return orgRole === 'org:admin';
    };

    return ok({
      userId,
      email,
      verifiedEmails,
      tenantId: orgId,
      tenantName: workspace.name,
      orgRole: orgRole ?? null,
      orgSlug: orgSlug ?? null,
      platformRole: isMasterAdmin ? 'master_admin' : 'tenant_admin',
      isPlatformAdmin: isMasterAdmin,
      isMasterAdmin,
      workspaceStatus: workspace.status,
      suspendedReason: workspace.suspendedReason,
      hasPermission,
    });
  },
);

export async function requireTenantPermissionServer(
  permission: TenantPermission,
): Promise<Result<AuthenticatedAdmin, AppError>> {
  const adminRes = await requireAdminServer();
  if (!adminRes.ok) return adminRes;

  if (!adminRes.value.hasPermission(permission)) {
    return err(
      appError(
        ERROR_CODES.FORBIDDEN,
        'Peran organisasi Anda tidak memiliki izin untuk aksi ini.',
        403,
      ),
    );
  }
  return adminRes;
}

/**
 * Restricts global SaaS Master Admin routes (tenant management/blocking, system monitor,
 * global R2/Supabase driver switching, cross-tenant storage browser, and PostgreSQL CRUD).
 */
export const requireMasterAdminServer = cache(
  async (): Promise<Result<AuthenticatedAdmin, AppError>> => {
    const adminRes = await requireAdminServer();
    if (!adminRes.ok) return adminRes;

    if (!adminRes.value.isMasterAdmin) {
      return err(
        appError(
          ERROR_CODES.FORBIDDEN,
          'Akses terbatas hanya untuk Master Admin platform.',
          403,
        ),
      );
    }

    return adminRes;
  },
);

/**
 * Returns the authenticated admin viewer when Clerk session is active,
 * or `null` for anonymous respondents without throwing.
 */
export async function resolveOptionalAdminViewerServer(): Promise<AuthenticatedAdmin | null> {
  try {
    const adminRes = await requireAdminServer();
    return adminRes.ok ? adminRes.value : null;
  } catch {
    return null;
  }
}
