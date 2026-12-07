import Image from 'next/image';
import Link from 'next/link';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';

const SESSION_STEPS = [
  {
    step: '01',
    title: 'Publish prompts and invite participants',
    description:
      'Organizers define spoken questions or binary choice branches and share a dedicated session link.',
  },
  {
    step: '02',
    title: 'Explicit consent and audio-only capture',
    description:
      'Participants review the disclosure notice, grant permission, and record spoken answers in their browser. Zero images or video are captured.',
  },
  {
    step: '03',
    title: 'Inspect audio, export spreadsheets, and back up',
    description:
      'Organizers review audio waveforms alongside transcripts, download Excel, JSON, or ZIP packages, and can back up archives to Discord, Telegram, or their own Google Drive.',
  },
] as const;

function GitHubMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/50 pb-5">
        <Link href={PAGE_ROUTES.HOME} className="flex items-center gap-2.5 text-foreground">
          <Image
            src="/images/ghost-mascot.png"
            alt=""
            width={1280}
            height={1229}
            className="h-7 w-auto"
          />
          <span className="text-base font-semibold tracking-tight">
            {APP_PUBLIC_INFO.APP_NAME}
          </span>
        </Link>

        <nav aria-label="Header links" className="flex flex-wrap items-center gap-2.5">
          <Button
            render={
              <a
                href={APP_PUBLIC_INFO.GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer noopener"
              />
            }
            nativeButton={false}
            variant="outline"
            className="min-h-11"
          >
            <GitHubMark />
            GitHub
          </Button>
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_LOGIN} />}
            nativeButton={false}
            className="min-h-11"
          >
            Admin Sign In
          </Button>
        </nav>
      </header>

      <main className="flex flex-1 flex-col gap-16 py-12 sm:py-16">
        <section className="grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              {APP_PUBLIC_INFO.APP_NAME}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-foreground/90 sm:text-lg">
              Collect consented voice answers through shared interview links, inspect audio
              waveforms with transcripts, and export clean archives to your own storage.
            </p>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Built as an audio-only qualitative interview tool for organizers who want clean Excel,
              JSON, and ZIP exports alongside optional Google Drive backups without third-party data
              lock-in.
            </p>
            <div className="pt-1">
              <a
                href="#workflow"
                className="inline-flex min-h-11 items-center text-sm font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
              >
                See how a session works
              </a>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-xs items-center justify-center py-4 md:max-w-sm md:justify-end">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle_at_center,oklch(0.98_0_0_/_0.14)_0%,transparent_70%)]"
            />
            <div className="relative transition-transform duration-200 hover:-translate-y-1">
              <Image
                src="/images/ghost-mascot.png"
                alt="open-question mascot"
                width={1280}
                height={1229}
                priority
                fetchPriority="high"
                className="h-auto w-56 select-none drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] sm:w-72"
              />
            </div>
          </div>
        </section>

        <section
          id="workflow"
          aria-labelledby="workflow-heading"
          className="grid gap-8 border-t border-border/50 pt-12 md:grid-cols-[0.36fr_0.64fr]"
        >
          <div className="space-y-2">
            <h2 id="workflow-heading" className="text-xl font-semibold tracking-tight text-foreground">
              How a session runs
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Structured voice collection from invite link to verified archive.
            </p>
          </div>

          <ol className="divide-y divide-border/50 border-t border-border/50 md:border-t-0">
            {SESSION_STEPS.map((item) => (
              <li
                key={item.step}
                className="flex items-start gap-4 py-5 first:pt-5 md:first:pt-0"
              >
                <span className="mt-0.5 font-mono text-xs text-muted-foreground">{item.step}</span>
                <div className="space-y-1">
                  <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="compliance-heading"
          className="grid gap-8 border-t border-border/50 pt-12 md:grid-cols-2"
        >
          <div className="space-y-2">
            <h2
              id="compliance-heading"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              Google Drive scope (drive.file)
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              When an administrator optionally links Google Drive,{' '}
              <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> requests only{' '}
              <code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs text-foreground">
                https://www.googleapis.com/auth/drive.file
              </code>
              . It only creates backup folders and uploads ZIP archives generated by this app,
              without reading or altering any other Drive files.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Audio-only scope and Google APIs Terms
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> collects only participant-consented spoken
              audio and structured text transcripts. It provides zero image or video generation
              features and prohibits non-consensual content, including AI-generated Non-Consensual
              Intimate Imagery (NCII), in full compliance with the Google APIs Terms of Service.
            </p>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border/50 pt-6 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-foreground">{APP_PUBLIC_INFO.APP_NAME}</span>
          <span>·</span>
          <a
            href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
          >
            {APP_PUBLIC_INFO.SUPPORT_EMAIL}
          </a>
        </div>

        <nav aria-label="Footer legal and source links" className="flex flex-wrap items-center gap-5">
          <a
            href={APP_PUBLIC_INFO.GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
          >
            GitHub
          </a>
          <Link
            href={PAGE_ROUTES.PRIVACY}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
          >
            Privacy Policy
          </Link>
          <Link
            href={PAGE_ROUTES.TERMS}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
          >
            Terms of Service
          </Link>
        </nav>
      </footer>
    </div>
  );
}
