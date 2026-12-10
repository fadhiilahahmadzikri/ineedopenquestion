import type { MetadataRoute } from 'next';
import { listPublicPublishedInterviews } from '@/entities/interview/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date(APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE);
  const coreEntries: MetadataRoute.Sitemap = [
    {
      url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.HOME}`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.PRIVACY}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.TERMS}`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];

  if (!process.env.DATABASE_URL && !process.env.DATABASE_DIRECT_URL) {
    return coreEntries;
  }

  const catalog = await listPublicPublishedInterviews({ limit: 100 });
  const publicInterviewEntries: MetadataRoute.Sitemap = catalog.items.map((item) => ({
    url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}`,
    lastModified: new Date(item.updatedAt),
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  return [...coreEntries, ...publicInterviewEntries];
}
