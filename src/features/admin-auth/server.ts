import 'server-only';
export {
  requireAdminServer,
  requireMasterAdminServer,
  requireTenantPermissionServer,
  resolveAdminReadTenantScope,
  resolveIsLegacyWorkspaceOwner,
  resolveIsPlatformAdmin,
  type AuthenticatedAdmin,
  type PlatformRole,
} from './api/require-admin.server';
