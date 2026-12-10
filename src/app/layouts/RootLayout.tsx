import type { Metadata, Viewport } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import type { ReactNode } from 'react';
import { APP_PUBLIC_INFO, CLERK_DARK_APPEARANCE, PAGE_ROUTES } from '@/shared/config';
import { fontVariables } from '../fonts';
import { Providers } from './Providers';
import '../styles/globals.css';

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

const ROOT_TITLE = `${APP_PUBLIC_INFO.APP_NAME} · ${APP_PUBLIC_INFO.APP_SUBTITLE}`;

export const metadata: Metadata = {
  metadataBase: new URL(APP_PUBLIC_INFO.CANONICAL_ORIGIN),
  applicationName: APP_PUBLIC_INFO.APP_NAME,
  title: {
    default: ROOT_TITLE,
    template: `%s · ${APP_PUBLIC_INFO.APP_NAME}`,
  },
  description: APP_PUBLIC_INFO.META_DESCRIPTION,
  alternates: { canonical: PAGE_ROUTES.HOME },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.png', type: 'image/png' },
      {
        url: APP_PUBLIC_INFO.BRAND_ICON_PATH,
        sizes: `${APP_PUBLIC_INFO.BRAND_ICON_SIZE}x${APP_PUBLIC_INFO.BRAND_ICON_SIZE}`,
        type: 'image/png',
      },
    ],
    apple: [{ url: '/apple-icon.png', type: 'image/png' }],
    shortcut: [APP_PUBLIC_INFO.BRAND_ICON_PATH],
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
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
    <ClerkProvider
      appearance={CLERK_DARK_APPEARANCE}
      signInUrl={PAGE_ROUTES.SIGN_IN}
      signUpUrl={PAGE_ROUTES.SIGN_UP}
      signInFallbackRedirectUrl={PAGE_ROUTES.SHARED}
      signUpFallbackRedirectUrl={PAGE_ROUTES.SHARED}
      afterSignOutUrl={PAGE_ROUTES.HOME}
    >
      <html lang="en" className={`${fontVariables} dark`} suppressHydrationWarning>
        <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
          <Providers>{children}</Providers>
        </body>
      </html>
    </ClerkProvider>
  );
}
