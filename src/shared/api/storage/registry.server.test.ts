import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const mockState = {
  settingRow: { activeProvider: 'r2' as 'r2' | 'supabase', updatedAt: new Date('2026-12-09T00:00:00Z') } as
    | { activeProvider: 'r2' | 'supabase'; updatedAt: Date }
    | null,
  r2Configured: true,
  supabaseConfigured: true,
};

vi.mock('@/shared/lib/db', () => ({
  storageSettings: { id: 'id', activeProvider: 'active_provider', updatedAt: 'updated_at' },
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (mockState.settingRow ? [mockState.settingRow] : []),
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        onConflictDoUpdate: () => ({
          returning: async () => (mockState.settingRow ? [mockState.settingRow] : []),
        }),
      }),
    }),
  }),
}));

vi.mock('./r2.driver', () => ({
  R2StorageDriver: class {
    readonly id = 'r2' as const;
    isConfigured() {
      return mockState.r2Configured;
    }
    getMissingConfigKeys() {
      return mockState.r2Configured ? [] : ['R2_ACCOUNT_ID'];
    }
  },
}));

vi.mock('./supabase.driver', () => ({
  SupabaseStorageDriver: class {
    readonly id = 'supabase' as const;
    isConfigured() {
      return mockState.supabaseConfigured;
    }
    getMissingConfigKeys() {
      return mockState.supabaseConfigured ? [] : ['SUPABASE_SECRET_KEY'];
    }
  },
}));

import {
  getActiveStorageDriver,
  setActiveStorageProvider,
} from './registry.server';

describe('storage driver registry', () => {
  beforeEach(() => {
    mockState.settingRow = { activeProvider: 'r2', updatedAt: new Date('2026-12-09T00:00:00Z') };
    mockState.r2Configured = true;
    mockState.supabaseConfigured = true;
  });

  it('refuses to silently fall back to supabase when active r2 driver is unconfigured', async () => {
    mockState.r2Configured = false;
    const res = await getActiveStorageDriver();

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED);
      expect(res.error.status).toBe(503);
    }
  });

  it('rejects switching active provider to an unconfigured driver', async () => {
    mockState.r2Configured = false;
    const res = await setActiveStorageProvider('r2', 'admin-1');

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED);
      expect(res.error.status).toBe(422);
    }
  });

  it('fails explicitly when storage_settings singleton row is missing', async () => {
    mockState.settingRow = null;
    const res = await getActiveStorageDriver();

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED);
    }
  });
});
