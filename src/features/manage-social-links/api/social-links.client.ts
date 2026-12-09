import { z } from 'zod';
import {
  createSocialLinkSchema,
  socialLinkRecordSchema,
  updateSocialLinkSchema,
  type CreateSocialLinkInput,
  type SocialLinkRecord,
  type UpdateSocialLinkInput,
} from '@/entities/social-link';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';

const socialLinksListSchema = z.object({
  items: z.array(socialLinkRecordSchema),
});

const deletedSocialSchema = z.object({
  id: z.string(),
});

export async function fetchSocialLinksClient(): Promise<SocialLinkRecord[]> {
  const payload = await fetchJson(API_ROUTES.ADMIN_SOCIALS, socialLinksListSchema, {
    cache: 'no-store',
  });
  return payload.items;
}

export async function createSocialLinkClient(
  input: CreateSocialLinkInput,
): Promise<SocialLinkRecord> {
  const payload = createSocialLinkSchema.parse(input);
  return fetchJson(API_ROUTES.ADMIN_SOCIALS, socialLinkRecordSchema, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateSocialLinkClient(
  socialId: string,
  input: UpdateSocialLinkInput,
): Promise<SocialLinkRecord> {
  const payload = updateSocialLinkSchema.parse(input);
  return fetchJson(API_ROUTES.ADMIN_SOCIAL(socialId), socialLinkRecordSchema, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteSocialLinkClient(socialId: string): Promise<{ id: string }> {
  return fetchJson(API_ROUTES.ADMIN_SOCIAL(socialId), deletedSocialSchema, {
    method: 'DELETE',
  });
}
