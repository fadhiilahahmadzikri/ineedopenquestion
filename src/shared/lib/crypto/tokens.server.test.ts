import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  computeSessionPresenceKey,
  decryptArchiveSecret,
  encryptArchiveSecret,
  hashSessionSecret,
} from './tokens.server';

describe('archive AES-256-GCM encryption', () => {
  const prevEnv = { ...process.env };

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
    process.env.DATABASE_URL = 'postgresql://postgres:pw@localhost:5432/postgres';
    process.env.APP_ORIGIN = 'http://localhost:3000';
    process.env.SESSION_TOKEN_PEPPER = '0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.CRON_SECRET = '0123456789abcdef0123456789abcdef';
  });

  afterEach(() => {
    process.env = { ...prevEnv };
  });

  it('encrypts with random IVs and verifies auth tag on decrypt', () => {
    const secret = JSON.stringify({ platform: 'telegram_bot', botToken: '9181:AAH...', chatId: '-1001' });
    const enc1 = encryptArchiveSecret(secret);
    const enc2 = encryptArchiveSecret(secret);

    expect(enc1).not.toBe(enc2);
    expect(decryptArchiveSecret(enc1)).toBe(secret);
    expect(decryptArchiveSecret(enc2)).toBe(secret);

    const tampered = `${enc1.slice(0, -4)}AAAA`;
    expect(() => decryptArchiveSecret(tampered)).toThrow();
  });

  it('derives deterministic 24-char opaque presence keys distinct from raw session secrets', () => {
    const k1a = computeSessionPresenceKey('11111111-1111-4111-8111-111111111111');
    const k1b = computeSessionPresenceKey('11111111-1111-4111-8111-111111111111');
    const k2 = computeSessionPresenceKey('22222222-2222-4222-8222-222222222222');

    expect(k1a).toMatch(/^[0-9a-f]{24}$/);
    expect(k1a).toBe(k1b);
    expect(k1a).not.toBe(k2);
    expect(k1a).not.toBe(hashSessionSecret('11111111-1111-4111-8111-111111111111'));
  });
});
