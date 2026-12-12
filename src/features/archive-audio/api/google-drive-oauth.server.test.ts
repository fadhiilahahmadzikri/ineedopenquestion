import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { sanitizeSafeAdminReturnTo } from './google-drive-oauth.server';

describe('sanitizeSafeAdminReturnTo', () => {
  it('accepts valid relative /admin paths with query strings', () => {
    expect(sanitizeSafeAdminReturnTo('/admin/interviews/123/edit?tab=questions')).toBe(
      '/admin/interviews/123/edit?tab=questions',
    );
    expect(sanitizeSafeAdminReturnTo(' /admin/archive ')).toBe('/admin/archive');
  });

  it('rejects external URLs, protocol-relative URLs, backslashes, and non-admin paths', () => {
    expect(sanitizeSafeAdminReturnTo('https://evil.example/admin')).toBeUndefined();
    expect(sanitizeSafeAdminReturnTo('//evil.example/admin')).toBeUndefined();
    expect(sanitizeSafeAdminReturnTo('/admin\\evil')).toBeUndefined();
    expect(sanitizeSafeAdminReturnTo('/login')).toBeUndefined();
    expect(sanitizeSafeAdminReturnTo('')).toBeUndefined();
    expect(sanitizeSafeAdminReturnTo(undefined)).toBeUndefined();
  });
});
