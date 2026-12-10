import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

const TERMS_TITLE = `Terms of Service · ${APP_PUBLIC_INFO.APP_NAME}`;
const TERMS_DESCRIPTION = `Terms of Service governing acceptable use, participant consent, archival integrations, and service terms for ${APP_PUBLIC_INFO.APP_NAME}.`;

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: TERMS_DESCRIPTION,
  alternates: { canonical: PAGE_ROUTES.TERMS },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'article',
    url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.TERMS}`,
    siteName: APP_PUBLIC_INFO.APP_NAME,
    title: TERMS_TITLE,
    description: TERMS_DESCRIPTION,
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
    title: TERMS_TITLE,
    description: TERMS_DESCRIPTION,
    images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
  },
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-12 text-sm leading-relaxed text-foreground">
      <header className="space-y-2 border-b border-border/60 pb-5">
        <p className="font-mono text-xs break-all text-muted-foreground">
          {APP_PUBLIC_INFO.APP_NAME} · {APP_PUBLIC_INFO.CANONICAL_ORIGIN}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Terms of Service: {APP_PUBLIC_INFO.APP_NAME}
        </h1>
        <p className="text-xs text-muted-foreground">
          Effective Date: {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Contact:{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </p>
      </header>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">1. Permitted Use</h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> provides structured voice interview collection,
          playback, transcription review, and archival tooling. Respondents may participate only using
          authorized session links. Organizers and administrators are solely responsible for
          obtaining lawful participant consent and complying with applicable privacy regulations for
          all interviews they publish.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          2. Google Drive, Google APIs Terms &amp; Acceptable Use
        </h2>
        <p>
          Connecting Google Drive (via the limited <code>drive.file</code> OAuth scope), Discord,
          Telegram, or custom HTTP webhooks is optional. Organizers must comply with the Google APIs
          Terms of Service and must never use <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> for
          unlawful surveillance, non-consensual recording, or harmful synthetic media such as
          AI-generated Non-Consensual Intimate Imagery (NCII). Before running permanent storage or
          database cleanup actions, organizers must confirm that exported ZIP, Excel, and JSON
          backups have been safely delivered and verified at their destination.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          3. Availability, Warranties &amp; Liability
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> is provided &ldquo;as is&rdquo; without
          warranties of uninterrupted availability. To the maximum extent permitted by law, the
          service maintainers are not liable for indirect data loss resulting from misconfigured
          external webhook credentials, expired third-party tokens, or manual purge operations
          executed by an administrator.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">4. Contact</h2>
        <p>
          Questions regarding these Terms may be sent to{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="text-foreground underline underline-offset-4"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Back to {APP_PUBLIC_INFO.APP_NAME} Home
        </Link>
        <Link
          href={PAGE_ROUTES.PRIVACY}
          className="underline underline-offset-4 hover:text-foreground"
        >
          Privacy Policy
        </Link>
      </footer>
    </main>
  );
}
