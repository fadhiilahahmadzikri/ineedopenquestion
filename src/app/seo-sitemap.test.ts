import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_PUBLIC_INFO } from '@/shared/config';

const listSitemapEntriesMock = vi.fn();

vi.mock('@/entities/interview/server', () => ({
  listPublicInterviewSitemapEntries: (...args: unknown[]) => listSitemapEntriesMock(...args),
}));

import { metadata as homeMetadata } from '../../app/page';
import sitemap from '../../app/sitemap';

describe('Public Indonesian SEO metadata & sitemap', () => {
  const prevDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = 'postgres://localhost/test';
  });

  afterEach(() => {
    if (prevDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDbUrl;
    }
  });

  it('publishes consistent Indonesian keywords, OpenGraph locale, and alternates on home page', () => {
    expect(homeMetadata.keywords).toEqual(
      expect.arrayContaining([...APP_PUBLIC_INFO.META_KEYWORDS]),
    );
    expect(homeMetadata.openGraph?.locale).toBe('id_ID');
    expect(homeMetadata.alternates?.languages).toEqual({
      'id-ID': '/',
      'x-default': '/',
    });
  });

  it('includes core pages plus published public interviews and degrades gracefully on DB error', async () => {
    listSitemapEntriesMock.mockResolvedValueOnce([
      { slug: 'patient-journey', updatedAt: '2026-12-10T10:00:00.000Z' },
    ]);

    const entries = await sitemap();
    expect(entries.map((e) => e.url)).toEqual([
      `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/`,
      `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/privacy`,
      `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/terms`,
      `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/i/patient-journey`,
    ]);
    expect(entries[0]?.lastModified).toEqual(new Date('2026-12-10T10:00:00.000Z'));

    listSitemapEntriesMock.mockRejectedValueOnce(new Error('DB cold start'));
    const fallbackEntries = await sitemap();
    expect(fallbackEntries).toHaveLength(3);
  });
});
