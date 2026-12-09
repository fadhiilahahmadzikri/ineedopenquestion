import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { scrubMeta } from './index';

describe('logger scrubMeta', () => {
  it('redacts sensitive email, invitation URL, subject, and token keys across objects and arrays', () => {
    const output = scrubMeta({
      email: 'respondent@example.com',
      emailAddress: 'admin@example.com',
      recipient: 'user@example.com',
      to: 'to@example.com',
      invitationUrl: 'https://openquestion.my.id/sign-up?__clerk_ticket=secret',
      subject: 'Undangan Wawancara Privat',
      accessToken: 'tok_123',
      nested: {
        Email: 'mixed-case@example.com',
        authorizationHeader: 'Bearer abc',
        safeCount: 3,
      },
      recipients: [
        { email: 'a@example.com', clerkInvitationId: 'inv_1', status: 'pending' },
        { recipient: 'b@example.com', safeId: 'row_2' },
      ],
    });

    expect(output.email).toBe('[REDACTED]');
    expect(output.emailAddress).toBe('[REDACTED]');
    expect(output.recipient).toBe('[REDACTED]');
    expect(output.to).toBe('[REDACTED]');
    expect(output.invitationUrl).toBe('[REDACTED]');
    expect(output.subject).toBe('[REDACTED]');
    expect(output.accessToken).toBe('[REDACTED]');
    expect(output.nested).toEqual({
      Email: '[REDACTED]',
      authorizationHeader: '[REDACTED]',
      safeCount: 3,
    });
    expect(output.recipients).toEqual([
      { email: '[REDACTED]', clerkInvitationId: '[REDACTED]', status: 'pending' },
      { recipient: '[REDACTED]', safeId: 'row_2' },
    ]);
  });
});
