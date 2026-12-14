import 'server-only';
export {
  requireAdminServer,
  requireMasterAdminServer,
  requireTenantPermissionServer,
  resolveAdminReadTenantScope,
  resolveAdminWriteTenantId,
  resolveIsLegacyWorkspaceOwner,
  resolveIsPlatformAdmin,
  resolveOptionalAdminViewerServer,
  type AuthenticatedAdmin,
  type PlatformRole,
} from './api/require-admin.server';
