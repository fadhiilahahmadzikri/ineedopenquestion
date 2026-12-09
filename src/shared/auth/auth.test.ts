import { describe, expect, it } from 'vitest';
import { PAGE_ROUTES } from '@/shared/config';
import {
  getPrimaryVerifiedClerkEmail,
  getVerifiedClerkEmails,
  sanitizeSafeRelativeRedirect,
} from './index';

describe('Clerk verified email resolution', () => {
  it('filters out unverified or failed email addresses completely', () => {
    const emails = getVerifiedClerkEmails({
      primaryEmailAddress: {
        emailAddress: 'Admin@Example.com',
        verification: { status: 'unverified' },
      },
      emailAddresses: [
        {
          emailAddress: 'Admin@Example.com',
          verification: { status: 'unverified' },
        },
        {
          emailAddress: '  Verified.User@Example.COM ',
          verification: { status: 'verified' },
        },
        {
          emailAddress: 'failed@example.com',
          verification: { status: 'failed' },
        },
      ],
    });

    expect(emails).toEqual(['verified.user@example.com']);
    expect(getPrimaryVerifiedClerkEmail({ primaryEmailAddress: { emailAddress: 'x@y.com' } })).toBeNull();
  });

  it('prefers verified primary email first and deduplicates repeated verified entries', () => {
    const emails = getVerifiedClerkEmails({
      primaryEmailAddress: {
        emailAddress: 'Primary@Example.com',
        verification: { status: 'verified' },
      },
      emailAddresses: [
        { emailAddress: 'secondary@example.com', verification: { status: 'verified' } },
        { emailAddress: 'primary@example.com', verification: { status: 'verified' } },
      ],
    });

    expect(emails).toEqual(['primary@example.com', 'secondary@example.com']);
    expect(
      getPrimaryVerifiedClerkEmail({
        primaryEmailAddress: {
          emailAddress: 'Primary@Example.com',
          verification: { status: 'verified' },
        },
      }),
    ).toBe('primary@example.com');
  });
});

describe('sanitizeSafeRelativeRedirect', () => {
  it('preserves safe same-origin relative URLs with query and hash', () => {
    expect(sanitizeSafeRelativeRedirect('/i/klinik-a?step=2#q1')).toBe('/i/klinik-a?step=2#q1');
    expect(sanitizeSafeRelativeRedirect(['/shared'])).toBe('/shared');
  });

  it('falls back to /shared for external origins, protocol-relative paths, backslashes, and auth loops', () => {
    expect(sanitizeSafeRelativeRedirect('https://evil.com/i/demo')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect('//evil.com')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect('/\\evil.com')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect('/sign-in?redirect_url=/admin')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect('/sign-up')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect('/i/bad\nLocation:evil.com')).toBe(PAGE_ROUTES.SHARED);
    expect(sanitizeSafeRelativeRedirect(undefined)).toBe(PAGE_ROUTES.SHARED);
  });
});
