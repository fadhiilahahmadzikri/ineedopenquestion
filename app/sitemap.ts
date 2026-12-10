import type { MetadataRoute } from 'next';
import { listPublicInterviewSitemapEntries } from '@/entities/interview/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export const dynamic = 'force-dynamic';

function withIndonesianAlternate(url: string): NonNullable<MetadataRoute.Sitemap[number]['alternates']> {
  return {
    languages: {
      'id-ID': url,
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const legalModified = new Date(APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE);
  let interviewRows: Array<{ slug: string; updatedAt: string }> = [];

  if (process.env.DATABASE_URL || process.env.DATABASE_DIRECT_URL) {
    try {
      interviewRows = await listPublicInterviewSitemapEntries(1000);
    } catch {
      interviewRows = [];
    }
  }

  const latestInterviewDate = interviewRows[0]?.updatedAt
    ? new Date(interviewRows[0].updatedAt)
    : legalModified;
  const homeUrl = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.HOME}`;
  const privacyUrl = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.PRIVACY}`;
  const termsUrl = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.TERMS}`;

  const coreEntries: MetadataRoute.Sitemap = [
    {
      url: homeUrl,
      lastModified: latestInterviewDate > legalModified ? latestInterviewDate : legalModified,
      changeFrequency: 'daily',
      priority: 1,
      alternates: withIndonesianAlternate(homeUrl),
    },
    {
      url: privacyUrl,
      lastModified: legalModified,
      changeFrequency: 'monthly',
      priority: 0.7,
      alternates: withIndonesianAlternate(privacyUrl),
    },
    {
      url: termsUrl,
      lastModified: legalModified,
      changeFrequency: 'monthly',
      priority: 0.7,
      alternates: withIndonesianAlternate(termsUrl),
    },
  ];

  const publicInterviewEntries: MetadataRoute.Sitemap = interviewRows.map((item) => {
    const url = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}`;
    return {
      url,
      lastModified: new Date(item.updatedAt),
      changeFrequency: 'daily',
      priority: 0.8,
      alternates: withIndonesianAlternate(url),
    };
  });

  return [...coreEntries, ...publicInterviewEntries];
}
