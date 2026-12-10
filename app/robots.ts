import type { MetadataRoute } from 'next';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [PAGE_ROUTES.HOME, PAGE_ROUTES.PRIVACY, PAGE_ROUTES.TERMS, '/i/'],
        disallow: [
          '/admin/',
          '/admin',
          '/api/',
          '/lab/',
          PAGE_ROUTES.SHARED,
          PAGE_ROUTES.SIGN_IN,
          PAGE_ROUTES.SIGN_UP,
        ],
      },
    ],
    host: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
    sitemap: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/sitemap.xml`,
  };
}
