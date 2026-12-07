import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { APP_PUBLIC_INFO } from '@/shared/config';
import { fontVariables } from '../fonts';
import { Providers } from './Providers';
import '../styles/globals.css';

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

const ROOT_TITLE = `${APP_PUBLIC_INFO.APP_NAME} · Voice Interview & Structured Archive Platform`;

export const metadata: Metadata = {
  metadataBase: new URL(APP_PUBLIC_INFO.CANONICAL_ORIGIN),
  title: {
    default: ROOT_TITLE,
    template: `%s · ${APP_PUBLIC_INFO.APP_NAME}`,
  },
  description: APP_PUBLIC_INFO.META_DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: APP_PUBLIC_INFO.APP_NAME,
    url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
    title: ROOT_TITLE,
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
    title: ROOT_TITLE,
    description: APP_PUBLIC_INFO.META_DESCRIPTION,
    images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
  },
  ...(googleSiteVerification ? { verification: { google: googleSiteVerification } } : {}),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#09090b',
};

export function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fontVariables} dark`} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
