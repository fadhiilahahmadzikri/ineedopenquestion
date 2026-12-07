import Link from 'next/link';
import {
  FileSpreadsheetIcon,
  HardDriveIcon,
  LockKeyholeIcon,
  MicIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';

const CAPABILITIES = [
  {
    icon: MicIcon,
    title: 'Consent-First Voice Interviews',
    description:
      'Participants access curated interview sessions via dedicated invitation links, review clear consent disclosures, and record spoken or quick-tap responses from any modern mobile or desktop browser.',
  },
  {
    icon: FileSpreadsheetIcon,
    title: 'Structured Review & Exports',
    description:
      'Organizers review audio waveforms alongside transcripts and export complete records into Excel (.xlsx), structured JSON, or bundled ZIP packages with full-UUID audio directories.',
  },
  {
    icon: HardDriveIcon,
    title: 'Optional Google Drive Backup (drive.file)',
    description:
      'Administrators can optionally authorize Google Drive using limited drive.file permissions so open-question uploads interview ZIP archives only into an application-managed folder without accessing other Drive files.',
  },
] as const;

export function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-5">
        <Link href={PAGE_ROUTES.HOME} className="flex items-center gap-2.5 text-foreground">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-secondary">
            <MicIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-semibold tracking-tight">
            {APP_PUBLIC_INFO.APP_NAME}
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground"
        >
          <Link href={PAGE_ROUTES.PRIVACY} className="hover:text-foreground">
            Privacy Policy
          </Link>
          <Link href={PAGE_ROUTES.TERMS} className="hover:text-foreground">
            Terms of Service
          </Link>
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_LOGIN} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            Admin Sign In
          </Button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col gap-10 py-10">
        <section className="space-y-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Voice Interview &amp; Structured Archive Platform
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {APP_PUBLIC_INFO.APP_NAME}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> is an audio-only qualitative interview and
            data archival platform for research teams and organizations. Organizers create
            structured questionnaires, participants record consented spoken responses through unique
            invitation links, and administrators review audio waveforms, export Excel/JSON/ZIP
            reports, and optionally back up those archives to their own Google Drive.
          </p>
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Platform wawancara suara terstruktur (khusus audio &amp; transkrip): narasumber mengisi
            persetujuan dan merekam jawaban suara melalui tautan undangan khusus, sementara admin
            dapat meninjau waveform, mengekspor Excel/JSON/ZIP, serta mencadangkan arsip ke Google
            Drive.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button render={<Link href={PAGE_ROUTES.PRIVACY} />} nativeButton={false} size="sm">
              <ShieldCheckIcon data-icon="inline-start" aria-hidden="true" />
              Read Privacy Policy
            </Button>
            <Button
              render={<Link href={PAGE_ROUTES.TERMS} />}
              nativeButton={false}
              variant="outline"
              size="sm"
            >
              Terms of Service
            </Button>
          </div>
        </section>

        <section aria-labelledby="how-it-works-heading" className="space-y-4">
          <h2 id="how-it-works-heading" className="text-lg font-semibold tracking-tight">
            Core Functionality &amp; Data Transparency
          </h2>

          <div className="grid gap-4 sm:grid-cols-3">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card p-4"
                >
                  <div className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-secondary">
                    <Icon className="size-4 text-foreground" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-5 text-xs leading-relaxed text-muted-foreground">
          <div className="flex items-start gap-3">
            <LockKeyholeIcon className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="text-sm font-medium text-foreground">
                How It Works, Google Drive Scope &amp; Acceptable Use
              </h2>
              <p>
                <strong>How Data Flows:</strong> (1) An administrator publishes an interview script
                in <strong>{APP_PUBLIC_INFO.APP_NAME}</strong>. (2) Invited respondents review
                informed consent and record audio-only responses or tap choices. (3) The
                administrator exports structured transcripts and audio bundles locally or via an
                explicitly connected backup destination.
              </p>
              <p>
                <strong>Minimal Google Drive Permission:</strong>{' '}
                <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> requests only{' '}
                <code>https://www.googleapis.com/auth/drive.file</code> when an administrator links
                Google Drive. We only create backup folders and upload interview ZIP archives
                generated by this app—never reading, listing, modifying, or sharing any other files
                in your Google Drive.
              </p>
              <p>
                <strong>Google APIs Terms &amp; Strict Acceptable Use Policy:</strong>{' '}
                <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> is strictly an audio-and-text interview
                archival tool. It provides zero image or video generation features, never uses Google
                APIs for training external models or generating synthetic imagery, and strictly
                prohibits any non-consensual content, including AI-generated Non-Consensual Intimate
                Imagery (NCII), in full compliance with the Google APIs Terms of Service.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5 text-xs text-muted-foreground">
        <span>
          {APP_PUBLIC_INFO.APP_NAME} · Contact:{' '}
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </span>
        <div className="flex items-center gap-4">
          <Link
            href={PAGE_ROUTES.PRIVACY}
            className="underline underline-offset-4 hover:text-foreground"
          >
            Privacy Policy
          </Link>
          <Link
            href={PAGE_ROUTES.TERMS}
            className="underline underline-offset-4 hover:text-foreground"
          >
            Terms of Service
          </Link>
        </div>
      </footer>
    </div>
  );
}
