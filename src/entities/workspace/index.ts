export type WorkspaceRole = 'org:admin' | 'org:member' | (string & {});

export type WorkspaceStatus = 'active' | 'suspended';

export const TENANT_PERMISSIONS = {
  INTERVIEWS_MANAGE: 'org:interviews:manage',
  RESPONSES_READ: 'org:responses:read',
  RESPONSES_MANAGE: 'org:responses:manage',
  WEBHOOKS_MANAGE: 'org:webhooks:manage',
  SOCIALS_MANAGE: 'org:socials:manage',
} as const;

export type TenantPermission = (typeof TENANT_PERMISSIONS)[keyof typeof TENANT_PERMISSIONS];

export interface WorkspaceBasicInfo {
  id: string;
  name: string;
  slug: string | null;
  status: WorkspaceStatus;
}

export interface WorkspaceSummary extends WorkspaceBasicInfo {
  ownerClerkUserId: string;
  isLegacyClaimable: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  createdAt: string;
  updatedAt: string;
  interviewCount: number;
  sessionCount: number;
  completedSessionCount: number;
  webhookCount: number;
  mediaBytes: number;
}
