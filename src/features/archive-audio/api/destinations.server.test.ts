import { describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const mockState = {
  rows: [] as Array<{
    id: string;
    name: string;
    platform: 'telegram_bot' | 'discord_webhook' | 'generic_webhook' | 'google_drive';
    encryptedConfig: string;
    maskedTarget: string;
    isEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    createdBy: string | null;
  }>,
};

vi.mock('@/shared/lib/crypto', () => ({
  encryptArchiveSecret: vi.fn((raw: string) => `enc:${raw}`),
  decryptArchiveSecret: vi.fn((encoded: string) => {
    if (encoded === 'tampered-or-wrong-pepper') {
      throw new Error('Unsupported state or unable to authenticate data');
    }
    return encoded.replace(/^enc:/, '');
  }),
}));

vi.mock('@/shared/lib/db', () => ({
  archiveDestinations: { id: 'id', tenantId: 'tenant_id', createdAt: 'created_at' },
  interviewArchiveDestinations: {},
  interviews: { id: 'id', tenantId: 'tenant_id' },
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () =>
          Object.assign(Promise.resolve(mockState.rows), {
            orderBy: async () => mockState.rows,
          }),
      }),
    }),
  }),
}));

import {
  listDecryptedDestinationsByIds,
  listMaskedDestinations,
  testDestinationConnectionUseCase,
} from './destinations.server';

describe('archive destination secret decryption portability', () => {
  it('throws a clear SESSION_TOKEN_PEPPER migration error if encrypted_config fails to decrypt', async () => {
    mockState.rows = [
      {
        id: '00000000-0000-4000-8000-0000000000d9',
        name: 'bot keren',
        platform: 'telegram_bot',
        encryptedConfig: 'tampered-or-wrong-pepper',
        maskedTarget: 'chat 5063…689',
        isEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: null,
      },
    ];

    await expect(
      listDecryptedDestinationsByIds(['00000000-0000-4000-8000-0000000000d9']),
    ).rejects.toThrow(/bot keren.*telegram_bot.*SESSION_TOKEN_PEPPER/i);

    const testRes = await testDestinationConnectionUseCase(
      'tenant-1',
      '00000000-0000-4000-8000-0000000000d9',
    );
    expect(testRes.ok).toBe(false);
    if (!testRes.ok) {
      expect(testRes.error.code).toBe(ERROR_CODES.INTERNAL_ERROR);
      expect(testRes.error.status).toBe(500);
      expect(testRes.error.message).toMatch(/SESSION_TOKEN_PEPPER/);
    }
  });

  it('marks credentialHealthy=false in listMaskedDestinations when encrypted_config cannot decrypt', async () => {
    mockState.rows = [
      {
        id: '00000000-0000-4000-8000-0000000000d9',
        name: 'bot keren',
        platform: 'telegram_bot',
        encryptedConfig: 'tampered-or-wrong-pepper',
        maskedTarget: 'chat 5063…689',
        isEnabled: true,
        createdAt: new Date('2026-12-07T00:00:00.000Z'),
        updatedAt: new Date('2026-12-07T00:00:00.000Z'),
        createdBy: null,
      },
      {
        id: '00000000-0000-4000-8000-0000000000da',
        name: 'Gdrive arch',
        platform: 'google_drive',
        encryptedConfig: 'enc:{"platform":"google_drive"}',
        maskedTarget: 'Drive: open-question-backup',
        isEnabled: true,
        createdAt: new Date('2026-12-09T00:00:00.000Z'),
        updatedAt: new Date('2026-12-09T00:00:00.000Z'),
        createdBy: null,
      },
    ];

    const list = await listMaskedDestinations('tenant-1');
    expect(list).toHaveLength(2);
    expect(list[0]?.credentialHealthy).toBe(false);
    expect(list[0]?.meta).toBeUndefined();
    expect(list[1]?.credentialHealthy).toBe(true);
    expect(list[1]?.meta).toEqual({});
  });

  it('populates safe non-secret meta without leaking secret tokens or URLs', async () => {
    mockState.rows = [
      {
        id: '00000000-0000-4000-8000-0000000000db',
        name: 'Telegram Riset',
        platform: 'telegram_bot',
        encryptedConfig:
          'enc:{"platform":"telegram_bot","botToken":"SECRET_TOKEN","chatId":"-100123","threadId":45}',
        maskedTarget: 'Chat -100123 · Topik 45',
        isEnabled: true,
        createdAt: new Date('2026-12-09T00:00:00.000Z'),
        updatedAt: new Date('2026-12-09T00:00:00.000Z'),
        createdBy: null,
      },
    ];

    const [dest] = await listMaskedDestinations('tenant-1');
    expect(dest?.meta).toEqual({ chatId: '-100123', threadId: 45 });
    expect(JSON.stringify(dest)).not.toContain('SECRET_TOKEN');
  });
});
