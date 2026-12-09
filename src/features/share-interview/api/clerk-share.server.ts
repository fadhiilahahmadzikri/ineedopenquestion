import 'server-only';
import { clerkClient } from '@clerk/nextjs/server';
import { PAGE_ROUTES } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';

export interface ClerkShareResolution {
  hasAccount: boolean;
  clerkInvitationId: string | null;
  actionUrl: string;
}

export async function findClerkUserByEmail(
  emailNormalized: string,
): Promise<{ id: string } | null> {
  const client = await clerkClient();
  const list = await client.users.getUserList({
    emailAddress: [emailNormalized],
    limit: 1,
  });
  const matched = list.data[0];
  return matched ? { id: matched.id } : null;
}

function buildFallbackSignUpUrl(appOrigin: string, slug: string): string {
  const signUp = new URL(PAGE_ROUTES.SIGN_UP, appOrigin);
  signUp.searchParams.set('redirect_url', PAGE_ROUTES.INTERVIEW_LANDING(slug));
  return signUp.toString();
}

/**
 * Resolves the destination link for Path B emails:
 * - Existing Clerk account -> direct interview link (/i/<slug>)
 * - New Clerk user -> Clerk invitation (notify: false) returning `invitation.url` with fallback to /sign-up?redirect_url=/i/<slug>
 */
export async function resolvePathBInvitationLink(input: {
  emailNormalized: string;
  slug: string;
  existingInvitationId: string | null;
  expiresInDays: number;
}): Promise<ClerkShareResolution> {
  const { APP_ORIGIN } = getServerEnv();
  const normalizedOrigin = APP_ORIGIN.replace(/\/$/, '');
  const existingUser = await findClerkUserByEmail(input.emailNormalized);
  if (existingUser) {
    return {
      hasAccount: true,
      clerkInvitationId: null,
      actionUrl: `${normalizedOrigin}${PAGE_ROUTES.INTERVIEW_LANDING(input.slug)}`,
    };
  }

  const client = await clerkClient();
  const fallbackUrl = buildFallbackSignUpUrl(normalizedOrigin, input.slug);
  const targetRedirectUrl = `${normalizedOrigin}${PAGE_ROUTES.INTERVIEW_LANDING(input.slug)}`;

  if (input.existingInvitationId) {
    try {
      const pending = await client.invitations.getInvitationList({
        query: input.emailNormalized,
        status: 'pending',
        limit: 10,
      });
      const existingPending = pending.data.find((inv) => inv.id === input.existingInvitationId);
      if (existingPending?.url) {
        return {
          hasAccount: false,
          clerkInvitationId: existingPending.id,
          actionUrl: existingPending.url,
        };
      }
    } catch {
      // Fall through to creating a fresh invitation or safe sign-up URL fallback.
    }
  }

  try {
    const invitation = await client.invitations.createInvitation({
      emailAddress: input.emailNormalized,
      redirectUrl: targetRedirectUrl,
      notify: false,
      expiresInDays: input.expiresInDays,
      publicMetadata: {
        invited_via: 'interview_share',
      },
    });
    return {
      hasAccount: false,
      clerkInvitationId: invitation.id,
      actionUrl: invitation.url || fallbackUrl,
    };
  } catch {
    // If an invitation already exists in Clerk from another session, keep DB email access working safely via /sign-up fallback.
    try {
      const pending = await client.invitations.getInvitationList({
        query: input.emailNormalized,
        status: 'pending',
        limit: 10,
      });
      const matchedPending = pending.data.find(
        (inv) => inv.emailAddress.trim().toLowerCase() === input.emailNormalized && inv.url,
      );
      if (matchedPending?.url) {
        return {
          hasAccount: false,
          clerkInvitationId: matchedPending.id,
          actionUrl: matchedPending.url,
        };
      }
    } catch {
      // Use /sign-up fallback cleanly.
    }

    return {
      hasAccount: false,
      clerkInvitationId: input.existingInvitationId,
      actionUrl: fallbackUrl,
    };
  }
}

export async function revokeClerkShareInvitationBestEffort(
  invitationId: string | null,
): Promise<void> {
  if (!invitationId) return;
  try {
    const client = await clerkClient();
    await client.invitations.revokeInvitation(invitationId);
  } catch {
    // Ignore errors when the invitation is already accepted, revoked, or expired.
  }
}
