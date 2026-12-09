export interface ClerkEmailVerificationLike {
  status?: string | null;
}

export interface ClerkEmailAddressLike {
  emailAddress?: string | null;
  verification?: ClerkEmailVerificationLike | null;
}

export interface ClerkUserEmailsLike {
  primaryEmailAddress?: ClerkEmailAddressLike | null;
  emailAddresses?: readonly ClerkEmailAddressLike[] | null;
}

/** Canonical email normalization for comparisons and DB lookups. */
export function normalizeEmailAddress(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isVerifiedClerkEmail(
  entry: ClerkEmailAddressLike | null | undefined,
): boolean {
  if (!entry?.emailAddress?.trim()) return false;
  return entry.verification?.status === 'verified';
}

/**
 * Extracts verified Clerk email addresses only.
 * Unverified addresses are never returned so email allowlists and private shares
 * cannot be bypassed by adding an unverified email to a Clerk account.
 */
export function getVerifiedClerkEmails(
  user: ClerkUserEmailsLike | null | undefined,
): string[] {
  if (!user) return [];
  const seen = new Set<string>();
  const verified: string[] = [];

  const pushIfVerified = (entry: ClerkEmailAddressLike | null | undefined) => {
    if (!isVerifiedClerkEmail(entry) || !entry?.emailAddress) return;
    const normalized = normalizeEmailAddress(entry.emailAddress);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    verified.push(normalized);
  };

  pushIfVerified(user.primaryEmailAddress);
  for (const entry of user.emailAddresses ?? []) {
    pushIfVerified(entry);
  }

  return verified;
}

export function getPrimaryVerifiedClerkEmail(
  user: ClerkUserEmailsLike | null | undefined,
): string | null {
  return getVerifiedClerkEmails(user)[0] ?? null;
}
