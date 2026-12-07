import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export const metadata: Metadata = {
  title: `Privacy Policy | ${APP_PUBLIC_INFO.APP_NAME}`,
  description: `Privacy Policy and Google API Services User Data disclosure for ${APP_PUBLIC_INFO.APP_NAME}.`,
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-6 py-12 text-sm leading-relaxed text-foreground">
      <header className="space-y-2 border-b border-border/60 pb-5">
        <p className="font-mono text-xs text-muted-foreground">
          {APP_PUBLIC_INFO.APP_NAME} · {APP_PUBLIC_INFO.CANONICAL_ORIGIN}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Privacy Policy — {APP_PUBLIC_INFO.APP_NAME}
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
        <h2 className="text-base font-medium text-foreground">1. Overview &amp; Controller</h2>
        <p>
          This Privacy Policy explains how <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> collects,
          processes, stores, and protects information when participants complete voice-first
          interview sessions and when authorized administrators configure exports or archive
          destinations.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">2. Information We Collect</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Interview Respondent Data:</strong> Collected only after a participant reads and
            explicitly submits consent before starting an interview. Includes recorded audio
            responses, speech transcripts, structured prompt/tap choices, question timings, browser
            compatibility diagnostics, and an optional display name if requested by the organizer.
          </li>
          <li>
            <strong>Administrator Account Data:</strong> Authentication email and session metadata
            managed through Supabase Auth for access to the private administrative dashboard.
          </li>
          <li>
            <strong>Google OAuth &amp; Drive Metadata (Optional):</strong> Only when an
            administrator explicitly connects Google Drive as an archive destination,{' '}
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> stores an encrypted OAuth refresh token and
            the identifier/name of the backup folder created inside their Drive.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">3. How We Use Collected Data</h2>
        <p>
          Collected information is used strictly to deliver interview prompts, play back recorded
          responses with waveforms for the interview organizer, generate structured Excel/JSON/ZIP
          exports, and send user-initiated backups to organizer-configured destinations.{' '}
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> never sells personal data, never uses data for
          targeted advertising, and never submits Google user data to train external AI or machine
          learning models.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          4. Google API Services User Data Policy (Limited Use Disclosure)
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong>&apos;s use and transfer to any other app of
          information received from Google APIs will adhere to the{' '}
          <a
            href="https://developers.google.com/terms/api-data-user-data-policy"
            target="_blank"
            rel="noreferrer noopener"
            className="text-foreground underline underline-offset-4"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Requested Scope:</strong>{' '}
            <code>https://www.googleapis.com/auth/drive.file</code> only (non-broad per-file
            access).
          </li>
          <li>
            <strong>Minimal Access:</strong> This permission lets{' '}
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> create a backup folder and upload interview
            ZIP packages generated by this app. It cannot read, search, modify, share, or delete
            any existing personal files in your Google Drive.
          </li>
          <li>
            <strong>Human Access:</strong> Google Drive contents are never accessed by humans or
            shared with unauthorized third parties; uploads happen exclusively when an authenticated
            administrator initiates a backup or configured scheduled database archive.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          5. Infrastructure, Security &amp; Third-Party Processors
        </h2>
        <p>
          All traffic is encrypted in transit via HTTPS/TLS. Webhook secrets and Google OAuth tokens
          are encrypted at rest using authenticated AES-256-GCM before persistence. Application
          hosting and databases are operated on Vercel and Supabase; optional archive deliveries
          transmit only to destinations explicitly configured by the administrator (Google Drive,
          Discord, Telegram, or custom HTTPS endpoints).
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          6. Retention, Deletion &amp; Revoking Access
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Administrators can clear audio files from primary storage, permanently purge backed-up
            interview sessions, or disconnect any destination directly from the admin panel.
          </li>
          <li>
            You may revoke <strong>{APP_PUBLIC_INFO.APP_NAME}</strong>&apos;s Google Drive access
            at any time via your{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer noopener"
              className="text-foreground underline underline-offset-4"
            >
              Google Account Third-Party Permissions
            </a>{' '}
            page or by deleting the channel inside the Webhooks dashboard.
          </li>
          <li>
            For data removal, access, or privacy questions, contact{' '}
            <a
              href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
              className="text-foreground underline underline-offset-4"
            >
              {APP_PUBLIC_INFO.SUPPORT_EMAIL}
            </a>
            .
          </li>
        </ul>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Back to {APP_PUBLIC_INFO.APP_NAME} Home
        </Link>
        <Link href={PAGE_ROUTES.TERMS} className="underline underline-offset-4 hover:text-foreground">
          Terms of Service
        </Link>
      </footer>
    </main>
  );
}
