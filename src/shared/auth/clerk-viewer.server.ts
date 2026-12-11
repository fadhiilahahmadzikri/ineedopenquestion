import 'server-only';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { getPrimaryVerifiedClerkEmail, getVerifiedClerkEmails } from './clerk-email';

export interface VerifiedClerkViewer {
  clerkUserId: string;
  primaryVerifiedEmail: string | null;
  verifiedEmails: string[];
}

export interface ClerkUserProfileSummary {
  imageUrl: string | null;
  fullName: string | null;
}

export async function getOptionalVerifiedClerkViewer(): Promise<VerifiedClerkViewer | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const user = await currentUser();
  return {
    clerkUserId: userId,
    primaryVerifiedEmail: getPrimaryVerifiedClerkEmail(user),
    verifiedEmails: getVerifiedClerkEmails(user),
  };
}

/**
 * Fetches public display fields for a Clerk user ID on the server with safe fallback to null
 * when Clerk lookup is unavailable or the user no longer exists.
 */
export async function resolveClerkUserProfileBestEffort(
  clerkUserId: string | null | undefined,
): Promise<ClerkUserProfileSummary | null> {
  const normalizedId = clerkUserId?.trim();
  if (!normalizedId) return null;

  try {
    const client = await clerkClient();
    const user = await client.users.getUser(normalizedId);
    const fullName =
      user.fullName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      null;
    const imageUrl = user.hasImage && user.imageUrl ? user.imageUrl : null;
    return { imageUrl, fullName };
  } catch {
    return null;
  }
}
