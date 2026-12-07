import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { APP_PUBLIC_INFO } from '@/shared/config';
import { fontVariables } from '../fonts';
import { Providers } from './Providers';
import '../styles/globals.css';

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(APP_PUBLIC_INFO.CANONICAL_ORIGIN),
  title: {
    default: `${APP_PUBLIC_INFO.APP_NAME} · Voice Interview & Structured Archive Platform`,
    template: `%s · ${APP_PUBLIC_INFO.APP_NAME}`,
  },
  description:
    'open-question is a voice-first structured interview platform with consent tracking, transcripts, multi-format exports, and optional user-authorized Google Drive archive backup.',
  robots: { index: true, follow: true },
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
