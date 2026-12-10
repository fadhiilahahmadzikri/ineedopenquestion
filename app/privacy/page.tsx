import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

const PRIVACY_TITLE = `Privacy Policy · ${APP_PUBLIC_INFO.APP_NAME}`;
const PRIVACY_DESCRIPTION = `Comprehensive Privacy Policy, data lifecycle, security controls, and Google API Services User Data disclosure for ${APP_PUBLIC_INFO.APP_NAME}.`;

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: PRIVACY_DESCRIPTION,
  alternates: { canonical: PAGE_ROUTES.PRIVACY },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'article',
    url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.PRIVACY}`,
    siteName: APP_PUBLIC_INFO.APP_NAME,
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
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
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
  },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-7 px-6 py-12 text-sm leading-relaxed text-foreground">
      <header className="space-y-2 border-b border-border/60 pb-5">
          <p className="font-mono text-xs break-all text-muted-foreground">
            {APP_PUBLIC_INFO.APP_NAME} · {APP_PUBLIC_INFO.CANONICAL_ORIGIN}
          </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Privacy Policy: {APP_PUBLIC_INFO.APP_NAME}
        </h1>
        <p className="text-xs text-muted-foreground">
          Effective Date: {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Last Updated:{' '}
          {APP_PUBLIC_INFO.LEGAL_EFFECTIVE_DATE} · Contact:{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </p>
      </header>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          1. Overview, Scope &amp; Data Controller
        </h2>
        <p>
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
            &ldquo;the Service&rdquo;), accessible at{' '}
            <code className="break-all">{APP_PUBLIC_INFO.CANONICAL_ORIGIN}</code>, is a structured
            audio-interview and archival platform. This Privacy Policy describes what personal data we collect from
          interview participants and administrators, how we use and protect that data, how optional
          Google Drive backups work, and how you can exercise deletion and revocation rights.
        </p>
        <p>
          For all privacy inquiries or data deletion requests, contact the application controller at{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="text-foreground underline underline-offset-4"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">2. Categories of Data We Collect</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Consented Respondent Interview Data:</strong> Captured strictly after a
            participant reads the interview notice and actively submits consent. Includes audio
            recordings (<code>.webm</code>, <code>.mp4</code>, or <code>.ogg</code>), speech
            transcripts, binary tap selections, skipped-question records, audio duration/byte sizes,
            question progression events, an optional display name when enabled by the interview
            organizer, and an optional or required selfie photograph captured at the end of the
            session only when configured for that interview (stored privately in configured object
            storage such as Cloudflare R2 or Supabase Storage). No continuous webcam video is recorded
            or stored.
          </li>
          <li>
            <strong>Session Cookies &amp; Local Offline Outbox:</strong> We store an essential
            signed session cookie (<code>vi_session</code>) to resume an active interview reliably,
            together with local browser IndexedDB records (<code>vi_outbox_*</code>) used strictly to
            retry failed uploads if network connectivity drops during an interview.
          </li>
          <li>
            <strong>Administrator Account Data:</strong> Authenticated organizer email addresses,
            organization memberships, and authentication session cookies managed via Clerk for
            accessing protected <code>/admin/*</code> routes.
          </li>
          <li>
            <strong>Technical Security Telemetry:</strong> Transient request IP hashes (for abuse
            rate-limiting), browser user-agent strings for audio codec compatibility diagnostics, and
            server error logs containing request IDs without raw audio content.
          </li>
          <li>
            <strong>Optional Google OAuth Credentials:</strong> Only when an authenticated
            administrator voluntarily connects a Google Drive destination, we store an encrypted
            Google OAuth refresh token plus the ID and user-chosen folder name (e.g.,{' '}
            <code>open-question-backup</code>) created inside that administrator&apos;s Google
            Drive.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">3. How We Use Collected Data</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Deliver guided interview questions and resume respondent sessions reliably.</li>
          <li>
            Convert respondent-consented voice answers into readable transcripts (via browser Web
            Speech API or organizer-configured speech-to-text transcription) for authorized
            interview review.
          </li>
          <li>
            Render audio waveform playback, structured search, and downloadable reports in Excel (
            <code>.xlsx</code>), structured <code>.json</code>, and <code>.zip</code> packages for
            the interview organizer.
          </li>
          <li>
            Upload organizer-initiated archive packages to user-selected storage destinations
            (Discord Webhook, Telegram Bot, custom HTTPS webhook, or Google Drive).
          </li>
          <li>
            Enforce API rate limits, prevent unauthorized administrative access, and maintain
            database availability.
          </li>
        </ul>
        <p>
          We do <strong>not</strong> sell or rent user data, do <strong>not</strong> display
          third-party advertising or behavioral tracking profiles, and do <strong>not</strong> use
          interview audio, transcripts, or Google user data to train external AI/ML foundation
          models.
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          4. Google API Services User Data Policy &amp; Limited Use Disclosure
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
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Google User Data Accessed:</strong> We request only the non-broad scope{' '}
            <code className="break-all">https://www.googleapis.com/auth/drive.file</code>. We do not
            request access to Google profile contacts, Gmail, Calendar, or broad Drive read/write
            scopes.
          </li>
          <li>
            <strong>How Google User Data Is Used:</strong> The authorized token is used exclusively
            when an authenticated administrator creates/selects an app-created folder and triggers
            a backup upload of interview ZIP packages or encrypted database snapshots.{' '}
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> cannot access, read, list, modify, or
            delete any file or folder in Google Drive that was not created by this app.
          </li>
          <li>
            <strong>How Google User Data Is Stored &amp; Protected:</strong> OAuth refresh tokens
            are encrypted before database storage using authenticated AES-256-GCM encryption and a
            server-side cryptographic pepper. OAuth state cookies use HMAC-SHA256 verification and
            short 10-minute expiration windows.
          </li>
          <li>
            <strong>No Unauthorized Sharing or Human Inspection:</strong> Google Drive tokens and
            uploaded backup archives are never shared with data brokers, advertisers, or unrelated
            third parties, and are never inspected by human personnel unless explicitly requested by
            the account owner for support troubleshooting or required by applicable law.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          5. Acceptable Use &amp; Prohibition of Harmful Synthetic Media (No AI NCII)
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> processes consented audio recordings and text
          transcripts strictly for legitimate qualitative interviews. The platform has no image or
          video synthesis capabilities and strictly prohibits generating, processing, uploading, or
          distributing non-consensual content, including AI-generated Non-Consensual Intimate
          Imagery (NCII), impersonation, or unlawful surveillance, in full compliance with Google
          APIs Terms of Service.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          6. Infrastructure Subprocessors &amp; Third-Party Transfers
        </h2>
        <p>
          We rely on reputable infrastructure providers bound by industry security standards:{' '}
          <strong>Vercel</strong> (application hosting and serverless API execution),{' '}
          <strong>Clerk</strong> (multi-tenant authentication and organization RBAC),{' '}
          <strong>Cloudflare R2</strong> (private object storage for audio and selfie media), and{' '}
          <strong>Supabase</strong> (PostgreSQL database and legacy/alternative object storage).
          When an administrator explicitly activates an external backup destination, archive files are
          transmitted directly to the configured endpoint (Google Drive API, Discord Webhook,
          Telegram Bot API, or custom HTTPS endpoint).
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">7. Security Controls</h2>
        <p>
          All communications between browsers, application servers, and external APIs use HTTPS/TLS
          encryption. Database tables enforce PostgreSQL Row Level Security (RLS), administrative
          actions validate authenticated sessions and same-origin headers, and sensitive tokens are
          encrypted with AES-256-GCM.
        </p>
      </section>

      <section className="space-y-2.5 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          8. Data Retention, Deletion &amp; Revoking Google Access
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Active Retention:</strong> Interview audio files and transcripts remain stored
            until deleted by an organizer, purged automatically after the interview&apos;s configured
            retention window, or removed via deletion request.
          </li>
          <li>
            <strong>In-App Purge Controls:</strong> Authenticated administrators can clear backed-up
            media objects from configured object storage (Cloudflare R2 or Supabase Storage) while
            keeping transcripts, or permanently purge completed/backed-up sessions and answers from
            PostgreSQL via the Admin Storage console.
          </li>
          <li>
            <strong>Revoking Google Access:</strong> You may revoke{' '}
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong>&apos;s access to Google Drive at any moment
            from{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer noopener"
              className="text-foreground underline underline-offset-4"
            >
              Google Account Third-Party Permissions
            </a>{' '}
            or by deleting the channel under <code>/admin/webhooks</code> (which removes the stored
            encrypted OAuth token immediately).
          </li>
          <li>
            <strong>Manual Erasure Requests:</strong> Participants or users may email{' '}
            <a
              href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
              className="text-foreground underline underline-offset-4"
            >
              {APP_PUBLIC_INFO.SUPPORT_EMAIL}
            </a>{' '}
            to request access, correction, or complete deletion of personal records; verified
            requests are processed within 7 business days.
          </li>
        </ul>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">
          9. Children&apos;s Privacy &amp; Policy Updates
        </h2>
        <p>
          <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> is intended for adult research participants
          and authorized administrators, and does not knowingly collect personal information from
          children under 13 (or applicable minimum consent age) without verified parental/guardian
          consent managed by the organizing institution. Material updates to this policy will be
          published on this page with an updated effective date.
        </p>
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
