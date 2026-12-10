import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

const authMock = vi.fn();
const currentUserMock = vi.fn();
const getOrgMock = vi.fn();
const syncWorkspaceMock = vi.fn();

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => authMock(),
  currentUser: () => currentUserMock(),
  clerkClient: async () => ({
    organizations: {
      getOrganization: (...args: unknown[]) => getOrgMock(...args),
    },
  }),
}));

vi.mock('@/entities/workspace/server', () => ({
  syncWorkspaceAndClaimLegacy: (...args: unknown[]) => syncWorkspaceMock(...args),
}));

import {
  requireAdminServer,
  requireMasterAdminServer,
  requireTenantPermissionServer,
  resolveAdminReadTenantScope,
  resolveAdminWriteTenantId,
} from './require-admin.server';

describe('Clerk B2B Multi-Tenant RBAC and Legacy Claiming', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PLATFORM_ADMIN_EMAILS = 'zikrifadhiilahahmad@gmail.com';
    process.env.PLATFORM_ADMIN_USER_IDS = '';
    process.env.LEGACY_WORKSPACE_OWNER_EMAILS = 'lexguarddidier@gmail.com';

    getOrgMock.mockResolvedValue({ name: 'Klinik Utama' });
    syncWorkspaceMock.mockResolvedValue({
      id: 'org_tenant_1',
      name: 'Klinik Utama',
      slug: 'klinik-utama',
      status: 'active',
      suspendedReason: null,
    });
  });

  it('rejects unauthenticated callers with 401 UNAUTHORIZED', async () => {
    authMock.mockResolvedValue({ userId: null, orgId: null });
    const res = await requireAdminServer();

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      expect(res.error.status).toBe(401);
    }
  });

  it('rejects authenticated users without an active Clerk organization with 403', async () => {
    authMock.mockResolvedValue({ userId: 'user_1', orgId: null });
    const res = await requireAdminServer();

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.FORBIDDEN);
      expect(res.error.status).toBe(403);
    }
  });

  it('keeps lexguarddidier@gmail.com as Tenant Admin with isLegacyOwner=true, never Master Admin', async () => {
    authMock.mockResolvedValue({
      userId: 'user_lex',
      orgId: 'org_lex',
      orgSlug: 'lex-clinic',
      orgRole: 'org:admin',
      has: () => true,
    });
    currentUserMock.mockResolvedValue({
      primaryEmailAddress: {
        emailAddress: 'lexguarddidier@gmail.com',
        verification: { status: 'verified' },
      },
      publicMetadata: {},
    });

    const adminRes = await requireAdminServer();
    expect(adminRes.ok).toBe(true);
    if (adminRes.ok) {
      expect(adminRes.value.isMasterAdmin).toBe(false);
      expect(adminRes.value.platformRole).toBe('tenant_admin');
      expect(adminRes.value.tenantId).toBe('org_lex');
    }

    expect(syncWorkspaceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org_lex',
        isLegacyOwner: true,
      }),
    );

    const masterRes = await requireMasterAdminServer();
    expect(masterRes.ok).toBe(false);
    if (!masterRes.ok) {
      expect(masterRes.error.status).toBe(403);
    }
  });

  it('grants master_admin to allowlisted email with isLegacyOwner=false', async () => {
    authMock.mockResolvedValue({
      userId: 'user_master',
      orgId: 'org_master',
      orgSlug: 'open-question-hq',
      orgRole: 'org:admin',
      has: () => true,
    });
    currentUserMock.mockResolvedValue({
      primaryEmailAddress: {
        emailAddress: 'zikrifadhiilahahmad@gmail.com',
        verification: { status: 'verified' },
      },
      publicMetadata: {},
    });

    const masterRes = await requireMasterAdminServer();
    expect(masterRes.ok).toBe(true);
    if (masterRes.ok) {
      expect(masterRes.value.isMasterAdmin).toBe(true);
      expect(masterRes.value.platformRole).toBe('master_admin');
    }

    expect(syncWorkspaceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org_master',
        isLegacyOwner: false,
      }),
    );
  });

  it('blocks suspended workspaces for Tenant Admin while keeping Master Admin access open', async () => {
    syncWorkspaceMock.mockResolvedValueOnce({
      id: 'org_tenant_1',
      name: 'Klinik Suspended',
      slug: 'klinik-suspended',
      status: 'suspended',
      suspendedReason: 'Pelanggaran ketentuan penggunaan',
    });
    authMock.mockResolvedValue({
      userId: 'user_tenant',
      orgId: 'org_tenant_1',
      orgSlug: 'klinik-suspended',
      orgRole: 'org:admin',
      has: () => true,
    });
    currentUserMock.mockResolvedValue({
      primaryEmailAddress: {
        emailAddress: 'owner@klinik.example',
        verification: { status: 'verified' },
      },
      publicMetadata: {},
    });

    const denied = await requireAdminServer();
    expect(denied.ok).toBe(false);
    if (!denied.ok) {
      expect(denied.error.code).toBe(ERROR_CODES.FORBIDDEN);
      expect(denied.error.message).toContain('Pelanggaran ketentuan penggunaan');
    }
  });

  it('enforces native Clerk org permissions for org:member vs org:admin', async () => {
    authMock.mockResolvedValue({
      userId: 'user_member',
      orgId: 'org_tenant_1',
      orgSlug: 'klinik-utama',
      orgRole: 'org:member',
      has: ({ permission }: { permission?: string }) =>
        permission === TENANT_PERMISSIONS.RESPONSES_READ,
    });
    currentUserMock.mockResolvedValue({
      primaryEmailAddress: {
        emailAddress: 'staff@klinik.example',
        verification: { status: 'verified' },
      },
      publicMetadata: {},
    });

    const canRead = await requireTenantPermissionServer(TENANT_PERMISSIONS.RESPONSES_READ);
    expect(canRead.ok).toBe(true);

    const canManageInterviews = await requireTenantPermissionServer(
      TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    );
    expect(canManageInterviews.ok).toBe(false);
    if (!canManageInterviews.ok) {
      expect(canManageInterviews.error.status).toBe(403);
    }
  });

  it('prevents cross-tenant read/write parameter tampering via tenant scope resolvers', () => {
    const tenantAdmin = { tenantId: 'org_A', isMasterAdmin: false };
    expect(resolveAdminReadTenantScope(tenantAdmin, 'org_B')).toBe('org_A');
    expect(resolveAdminReadTenantScope(tenantAdmin, 'all')).toBe('org_A');
    expect(resolveAdminWriteTenantId(tenantAdmin, 'org_B')).toBe('org_A');
    expect(resolveAdminWriteTenantId(tenantAdmin, 'all')).toBe('org_A');

    const masterAdmin = { tenantId: 'org_master', isMasterAdmin: true };
    expect(resolveAdminReadTenantScope(masterAdmin, 'all')).toBeUndefined();
    expect(resolveAdminReadTenantScope(masterAdmin, undefined)).toBeUndefined();
    expect(resolveAdminReadTenantScope(masterAdmin, 'org_B')).toBe('org_B');
    expect(resolveAdminWriteTenantId(masterAdmin, 'org_B')).toBe('org_B');
    expect(resolveAdminWriteTenantId(masterAdmin, 'all')).toBe('org_master');
    expect(resolveAdminWriteTenantId(masterAdmin, undefined)).toBe('org_master');
  });

  it('ignores unverified Clerk emails for platform admin and legacy owner allowlists', async () => {
    authMock.mockResolvedValue({
      userId: 'user_unverified',
      orgId: 'org_other',
      orgSlug: 'other-org',
      orgRole: 'org:admin',
      has: () => true,
    });
    currentUserMock.mockResolvedValue({
      primaryEmailAddress: {
        emailAddress: 'zikrifadhiilahahmad@gmail.com',
        verification: { status: 'unverified' },
      },
      emailAddresses: [
        {
          emailAddress: 'lexguarddidier@gmail.com',
          verification: { status: 'failed' },
        },
      ],
      publicMetadata: {},
    });

    const adminRes = await requireAdminServer();
    expect(adminRes.ok).toBe(true);
    if (adminRes.ok) {
      expect(adminRes.value.email).toBeNull();
      expect(adminRes.value.isMasterAdmin).toBe(false);
    }

    expect(syncWorkspaceMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org_other',
        isLegacyOwner: false,
      }),
    );
  });
});
