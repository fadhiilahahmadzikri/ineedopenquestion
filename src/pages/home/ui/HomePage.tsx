import Link from 'next/link';
import {
  listPublicPublishedInterviews,
  type PublicInterviewCatalogResult,
} from '@/entities/interview/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import {
  CornerAnchorSquares,
  DashedHorizontalRule,
  DotBackdrop,
  RailSection,
} from '@/shared/ui/landing-rails';
import { LandingHeroCard } from './LandingHeroCard';
import { GitHubMark, LandingSiteHeader } from './LandingSiteHeader';
import { PublicInterviewCarouselSection } from './PublicInterviewCarouselSection';

const WORKFLOW_STEPS = [
  {
    id: 'discover-link',
    title: 'Cari penyelenggara atau buka tautan sesi langsung',
    detail:
      'Responden menemukan wawancara aktif berdasarkan nama pembuat di katalog beranda atau langsung membuka tautan /i/[slug] tanpa perlu mendaftar akun.',
  },
  {
    id: 'consent-voice',
    title: 'Persetujuan eksplisit sebelum perekaman suara dimulai',
    detail:
      'Setiap sesi diawali layar pemberitahuan izin perekaman suara dan retensi data. Aplikasi tidak pernah merekam video webcam secara terus-menerus.',
  },
  {
    id: 'optional-selfie',
    title: 'Dokumentasi foto selfie akhir sesi saat diaktifkan penyelenggara',
    detail:
      'Bila wawancara mengaktifkan verifikasi opsional atau wajib, responden mengambil satu foto pratinjau yang dapat diulang sebelum pengiriman final.',
  },
  {
    id: 'multi-archive',
    title: 'Ekspor lokal serta backup ke R2, Telegram, Discord, atau Google Drive',
    detail:
      'Penyelenggara meninjau gelombang suara dan transkrip terstruktur, mengunduh Excel (.xlsx), JSON, dan ZIP lokal, serta memilih driver storage R2 atau Supabase.',
  },
] as const;

const ARCHIVE_STRUCTURE = [
  {
    path: 'parts/<batch>-part-01-of-NN/jawaban-wawancara.xlsx',
    note: 'Two-sheet Excel workbook containing per-answer transcripts and session summaries.',
  },
  {
    path: 'parts/<batch>-part-01-of-NN/jawaban-wawancara.json',
    note: 'Structured JSON export with question prompts, polarities, durations, and timestamps.',
  },
  {
    path: 'parts/<batch>-part-01-of-NN/manifest.json',
    note: 'Batch metadata and file index used to merge split ZIP chunks cleanly without collisions.',
  },
  {
    path: 'audio/<slug>/<sessionId>/<no>-<questionId>__<answerId>.webm',
    note: 'Participant voice audio stored cleanly inside isolated storage keys.',
  },
] as const;

const FAQ_ITEMS = [
  {
    id: 'no-account',
    question: 'Apakah narasumber harus membuat akun atau login dulu untuk ikut wawancara?',
    answer:
      'Tidak perlu. Responden cukup memilih kartu wawancara dari nama pembuat di katalog beranda atau membuka tautan sesi yang dibagikan, membaca izin perekaman, lalu langsung menjawab dengan suara.',
  },
  {
    id: 'find-creator',
    question: 'Bagaimana cara menemukan wawancara dari peneliti atau organisasi tertentu?',
    answer:
      'Ketik nama penyelenggara pada kolom pencarian di bagian Jelajahi Wawancara Aktif atau klik chip nama penyelenggara yang tersedia, lalu tekan Mulai Wawancara pada kartu yang sesuai.',
  },
  {
    id: 'selfie-moment',
    question: 'Apakah kamera menyala sepanjang wawancara atau kapan foto selfie diambil?',
    answer:
      'Kamera tidak pernah merekam video terus-menerus. Apabila penyelenggara mengaktifkan fitur selfie (opsional maupun wajib), layar pengambilan foto hanya muncul di tahap akhir sebelum konfirmasi pengiriman.',
  },
  {
    id: 'google-drive-scope',
    question: 'Mengapa panel admin meminta izin Google Drive drive.file bagi penyelenggara?',
    answer:
      'Izin tersebut bersifat opsional khusus penyelenggara yang ingin mencadangkan arsip ZIP jawaban secara otomatis ke folder Google Drive miliknya sendiri. open-question tidak membaca atau mengubah file pribadi lain di luar folder yang dibuatnya.',
  },
] as const;

export async function HomePage() {
  let initialCatalog: PublicInterviewCatalogResult = { items: [], organizers: [] };
  let initialError: string | null = null;

  try {
    initialCatalog = await listPublicPublishedInterviews({ limit: 48 });
  } catch {
    initialError =
      'Katalog wawancara belum dapat dimuat dari database saat ini. Coba muat ulang beberapa saat lagi.';
  }

  return (
    <div className="relative flex min-h-svh w-full flex-col overflow-x-clip bg-background">
      <DotBackdrop />
      <LandingSiteHeader />

      <main className="relative z-10 flex flex-1 flex-col">
        <LandingHeroCard />

        <PublicInterviewCarouselSection
          initialCatalog={initialCatalog}
          initialError={initialError}
        />

        <RailSection id="workflow" className="pb-6 md:pb-8">
          <div className="relative grid grid-cols-1 border-y border-border bg-background lg:grid-cols-[5fr_8fr]">
            <CornerAnchorSquares />

            <div className="flex flex-col justify-between gap-4 border-b border-border p-6 md:p-8 lg:border-r lg:border-b-0">
              <div className="space-y-2.5">
                <h2 className="text-2xl leading-tight font-semibold tracking-tight text-foreground md:text-3xl">
                  Bagaimana satu sesi wawancara berjalan
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Narasumber cukup berfokus menjawab dari browser tanpa akun, sementara penyelenggara
                  mengelola pertanyaan bercabang, transkrip, serta tujuan penyimpanan.
                </p>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Media audio dan foto tersimpan terpisah berdasarkan driver aktif per konfigurasi
                server, tetap dapat dibuka meski administrator mengganti penyedia penyimpanan.
              </p>
            </div>

            <div className="p-4 md:p-6">
              <GroupedSection>
                <GroupedList>
                  {WORKFLOW_STEPS.map((item, idx) => (
                    <GroupedListItem key={item.id} className="flex items-start gap-3.5">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-surface-tray text-xs font-semibold text-foreground ring-1 ring-border/70">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                        <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                      </div>
                    </GroupedListItem>
                  ))}
                </GroupedList>
              </GroupedSection>
            </div>
          </div>
        </RailSection>

        <RailSection id="privacy-archive" className="pb-6 md:pb-8">
          <div className="relative grid grid-cols-1 border-y border-border bg-background md:grid-cols-2">
            <CornerAnchorSquares />

            <div className="flex flex-col gap-4 border-b border-border p-6 md:border-r md:border-b-0 md:p-8">
              <div className="space-y-2">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  Google Drive ZIP archive layout (drive.file)
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  When an organizer connects Google Drive, <strong>{APP_PUBLIC_INFO.APP_NAME}</strong>{' '}
                  requests only{' '}
                  <code className="break-all rounded bg-surface-tray px-1.5 py-0.5 text-xs text-foreground">
                    https://www.googleapis.com/auth/drive.file
                  </code>{' '}
                  to create its dedicated backup folder and upload archive ZIP parts containing:
                </p>
              </div>

              <GroupedSection>
                <GroupedList>
                  {ARCHIVE_STRUCTURE.map((entry) => (
                    <GroupedListItem key={entry.path} className="space-y-1 py-3">
                      <p className="break-all text-xs font-medium text-foreground">{entry.path}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{entry.note}</p>
                    </GroupedListItem>
                  ))}
                </GroupedList>
              </GroupedSection>
            </div>

            <div className="flex flex-col justify-between gap-5 p-6 md:p-8">
              <div className="space-y-3">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  Google APIs Terms and participant privacy notice
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> is an open-source voice interview and
                  response archival web application. It only accesses folders and ZIP archives that
                  it creates under <code>drive.file</code> and never reads, indexes, or alters any
                  pre-existing user files.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  All interviews are strictly participant-consented voice interviews with optional
                  end-of-session still selfie documentation configured by the organizer. The
                  application provides zero image or video generation features and strictly prohibits
                  any non-consensual content, including AI-generated Non-Consensual Intimate Imagery
                  (NCII), in full compliance with the Google APIs Terms of Service.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-muted-foreground">
                <Link
                  href={PAGE_ROUTES.PRIVACY}
                  className="inline-flex min-h-11 items-center rounded-xl bg-surface-tray px-3.5 font-medium text-foreground transition-colors hover:bg-muted"
                >
                  Privacy Policy
                </Link>
                <Link
                  href={PAGE_ROUTES.TERMS}
                  className="inline-flex min-h-11 items-center rounded-xl bg-surface-tray px-3.5 font-medium text-foreground transition-colors hover:bg-muted"
                >
                  Terms of Service
                </Link>
              </div>
            </div>
          </div>
        </RailSection>

        <RailSection id="faq" className="pb-10 md:pb-12">
          <div className="relative grid grid-cols-1 border-y border-border bg-background lg:grid-cols-[5fr_7fr]">
            <CornerAnchorSquares />

            <div className="flex flex-col gap-2.5 border-b border-border p-6 md:p-8 lg:border-r lg:border-b-0">
              <h2 className="text-2xl leading-tight font-semibold tracking-tight text-foreground md:text-3xl">
                Pertanyaan yang sering diajukan
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Ringkasan akses narasumber, cara mencari pembuat wawancara, kebijakan kamera, dan
                pengelolaan arsip.
              </p>
            </div>

            <div className="p-4 md:p-6">
              <Accordion multiple={false} className="w-full">
                {FAQ_ITEMS.map((item) => (
                  <AccordionItem key={item.id} value={item.id} className="px-2">
                    <AccordionTrigger className="min-h-11 py-4 text-left text-sm font-medium text-foreground hover:no-underline sm:text-[15px]">
                      {item.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-4 text-sm leading-relaxed text-muted-foreground">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </RailSection>
      </main>

      <footer className="relative z-10 w-full overflow-x-clip">
        <DashedHorizontalRule />
        <RailSection className="py-6 md:py-8">
          <div className="flex flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center md:px-8">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="text-sm font-semibold text-foreground">
                {APP_PUBLIC_INFO.APP_NAME}
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              >
                {APP_PUBLIC_INFO.SUPPORT_EMAIL}
              </a>
            </div>

            <nav
              aria-label="Tautan hukum dan portal"
              className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground"
            >
              <a
                href={APP_PUBLIC_INFO.GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:text-foreground"
              >
                <GitHubMark />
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
              <Link
                href={PAGE_ROUTES.SIGN_IN}
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              >
                Organizer Sign In
              </Link>
            </nav>
          </div>
        </RailSection>
      </footer>
    </div>
  );
}
