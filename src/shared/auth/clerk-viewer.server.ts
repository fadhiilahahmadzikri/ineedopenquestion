import 'server-only';
import { auth, currentUser } from '@clerk/nextjs/server';
import { getPrimaryVerifiedClerkEmail, getVerifiedClerkEmails } from './clerk-email';

export interface VerifiedClerkViewer {
  clerkUserId: string;
  primaryVerifiedEmail: string | null;
  verifiedEmails: string[];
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
