import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_DASHBOARD_DITHER_CONFIG, DEFAULT_MASCOT_CONFIG } from '@/shared/config';

const { mockGetRow, mockUpsertMascot, mockUpsertDither } = vi.hoisted(() => ({
  mockGetRow: vi.fn(),
  mockUpsertMascot: vi.fn(),
  mockUpsertDither: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('./studio-appearance.repo.server', () => ({
  getStudioAppearanceRow: mockGetRow,
  upsertStudioMascotConfigRow: mockUpsertMascot,
  upsertStudioDitherConfigRow: mockUpsertDither,
}));

import {
  getDitherSettingsForAdminUseCase,
  getMascotSettingsForAdminUseCase,
  updateDitherConfigUseCase,
  updateMascotConfigUseCase,
} from './studio-appearance.service.server';

describe('studio-appearance service use cases', () => {
  beforeEach(() => {
    mockGetRow.mockReset();
    mockUpsertMascot.mockReset();
    mockUpsertDither.mockReset();
  });

  it('sanitizes and persists mascot settings in singleton storage row', async () => {
    const now = new Date('2026-12-12T10:00:00.000Z');
    mockUpsertMascot.mockResolvedValue({
      mascotConfig: { ...DEFAULT_MASCOT_CONFIG, emotion: 'angry', angryBodyColor: '#EF4444' },
      updatedAt: now,
    });

    const res = await updateMascotConfigUseCase({
      actorClerkUserId: 'user_admin_1',
      config: { emotion: 'angry', angryBodyColor: '#ef4444', batCount: 99 },
    });

    expect(res.ok).toBe(true);
    expect(mockUpsertMascot).toHaveBeenCalledWith(
      expect.objectContaining({
        updatedByClerkUserId: 'user_admin_1',
        mascotConfig: expect.objectContaining({
          emotion: 'angry',
          angryBodyColor: '#EF4444',
          batCount: 10,
        }),
      }),
    );
    if (res.ok) {
      expect(res.value.config.angryBodyColor).toBe('#EF4444');
      expect(res.value.updatedAt).toBe(now.toISOString());
    }
  });

  it('sanitizes and persists dither settings in singleton storage row', async () => {
    const now = new Date('2026-12-12T10:05:00.000Z');
    mockUpsertDither.mockResolvedValue({
      ditherConfig: { ...DEFAULT_DASHBOARD_DITHER_CONFIG, textureId: 'floyd-steinberg', opacity: 0.42 },
      updatedAt: now,
    });

    const res = await updateDitherConfigUseCase({
      actorClerkUserId: 'user_admin_2',
      config: { textureId: 'floyd-steinberg', opacity: 0.42 },
    });

    expect(res.ok).toBe(true);
    expect(mockUpsertDither).toHaveBeenCalledWith(
      expect.objectContaining({
        updatedByClerkUserId: 'user_admin_2',
        ditherConfig: expect.objectContaining({
          textureId: 'floyd-steinberg',
          opacity: 0.42,
        }),
      }),
    );
  });

  it('returns explicit error Result when admin fetch fails', async () => {
    mockGetRow.mockRejectedValue(new Error('DB down'));

    const mascotRes = await getMascotSettingsForAdminUseCase();
    const ditherRes = await getDitherSettingsForAdminUseCase();

    expect(mascotRes.ok).toBe(false);
    expect(ditherRes.ok).toBe(false);
  });
});
