import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HomePage } from '@/pages/home';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { LandingSkeleton } from '@/widgets/page-skeletons';

export const dynamic = 'force-dynamic';

const HOME_TITLE = `${APP_PUBLIC_INFO.APP_NAME} | Voice Interview & Structured Archive App`;

export const metadata: Metadata = {
  title: {
    absolute: HOME_TITLE,
  },
  description: APP_PUBLIC_INFO.META_DESCRIPTION,
  alternates: { canonical: PAGE_ROUTES.HOME },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
    siteName: APP_PUBLIC_INFO.APP_NAME,
    title: HOME_TITLE,
    description: APP_PUBLIC_INFO.META_DESCRIPTION,
    images: [
      {
        url: APP_PUBLIC_INFO.OG_IMAGE_PATH,
        width: APP_PUBLIC_INFO.OG_IMAGE_WIDTH,
        height: APP_PUBLIC_INFO.OG_IMAGE_HEIGHT,
        alt: APP_PUBLIC_INFO.OG_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_TITLE,
    description: APP_PUBLIC_INFO.META_DESCRIPTION,
    images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
  },
};

export default function RootHomePage() {
  return (
    <Suspense fallback={<LandingSkeleton />}>
      <HomePage />
    </Suspense>
  );
}
