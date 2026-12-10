import type { MetadataRoute } from 'next';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_PUBLIC_INFO.APP_NAME} · ${APP_PUBLIC_INFO.APP_SUBTITLE}`,
    short_name: APP_PUBLIC_INFO.APP_NAME,
    description: APP_PUBLIC_INFO.META_DESCRIPTION,
    lang: APP_PUBLIC_INFO.SITE_LANGUAGE,
    categories: ['productivity', 'business', 'education'],
    start_url: PAGE_ROUTES.HOME,
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#09090b',
    icons: [
      {
        src: APP_PUBLIC_INFO.BRAND_ICON_PATH,
        sizes: `${APP_PUBLIC_INFO.BRAND_ICON_SIZE}x${APP_PUBLIC_INFO.BRAND_ICON_SIZE}`,
        type: 'image/png',
      },
      {
        src: '/icon.png',
        sizes: `${APP_PUBLIC_INFO.BRAND_ICON_SIZE}x${APP_PUBLIC_INFO.BRAND_ICON_SIZE}`,
        type: 'image/png',
      },
    ],
  };
}
