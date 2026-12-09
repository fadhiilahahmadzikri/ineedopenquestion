import 'server-only';
import type {
  CreateSocialLinkInput,
  SocialLinkRecord,
  UpdateSocialLinkInput,
} from '@/entities/social-link';
import {
  createSocialLinkRecord,
  deleteSocialLinkRecord,
  listSocialLinksForAdmin,
  updateSocialLinkRecord,
} from '@/entities/social-link/server';
import type { AppError } from '@/shared/lib/errors';
import { ok, type Result } from '@/shared/lib/result';

export async function listSocialLinksUseCase(
  tenantId: string,
): Promise<Result<SocialLinkRecord[], AppError>> {
  const rows = await listSocialLinksForAdmin(tenantId);
  return ok(rows);
}

export async function createSocialLinkUseCase(
  tenantId: string,
  adminUserId: string,
  input: CreateSocialLinkInput,
): Promise<Result<SocialLinkRecord, AppError>> {
  return createSocialLinkRecord(tenantId, adminUserId, input);
}

export async function updateSocialLinkUseCase(
  tenantId: string,
  socialId: string,
  input: UpdateSocialLinkInput,
): Promise<Result<SocialLinkRecord, AppError>> {
  return updateSocialLinkRecord(tenantId, socialId, input);
}

export async function deleteSocialLinkUseCase(
  tenantId: string,
  socialId: string,
): Promise<Result<{ id: string }, AppError>> {
  return deleteSocialLinkRecord(tenantId, socialId);
}
