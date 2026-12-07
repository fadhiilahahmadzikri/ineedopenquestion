import type { MetadataRoute } from 'next';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE);
  return [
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
}
