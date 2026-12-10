import Link from 'next/link';
import { CheckCircle2Icon, Link2Icon, MicIcon, ShieldCheckIcon } from 'lucide-react';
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
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { LandingHeroCard } from './LandingHeroCard';
import { LandingSeoJsonLd } from './LandingSeoJsonLd';
import { GitHubMark, LandingSiteHeader } from './LandingSiteHeader';
import { LandingWorkflowDiagram } from './LandingWorkflowDiagram';
import { PublicInterviewCarouselSection } from './PublicInterviewCarouselSection';

const TUTORIAL_STEPS = [
  {
    id: 'open',
    title: 'Buka kartu atau tautan wawancara',
    detail:
      'Cari nama penyelenggara di atas dan langsung masuk dari browser tanpa perlu mendaftar akun terlebih dahulu.',
    icon: Link2Icon,
  },
  {
    id: 'consent',
    title: 'Baca pemberitahuan dan berikan izin',
    detail:
      'Anda dapat membaca tujuan wawancara beserta pemberitahuan penggunaan suara dengan jelas sebelum mulai berbicara.',
    icon: ShieldCheckIcon,
  },
  {
    id: 'speak',
    title: 'Ceritakan jawaban lewat suara',
    detail:
      'Rekam jawaban satu per satu dengan tempo santai dan tinjau ulang sebelum dikirim.',
    icon: MicIcon,
  },
  {
    id: 'done',
    title: 'Tersimpan aman untuk penyelenggara',
    detail:
      'Rekaman suara dan ringkasan jawaban diterima penyelenggara dalam bentuk dokumen siap olah.',
    icon: CheckCircle2Icon,
  },
] as const;

const FAQ_ITEMS = [
  {
    id: 'no-account',
    question: 'Apakah narasumber harus membuat akun atau login dulu untuk ikut wawancara?',
    answer:
      'Tidak perlu. Responden cukup memilih kartu wawancara dari nama penyelenggara di beranda atau membuka tautan undangan, membaca pemberitahuan izin, lalu langsung menjawab lewat rekaman suara.',
  },
  {
    id: 'use-cases',
    question: 'Untuk skenario apa saja platform wawancara online open-question cocok digunakan?',
    answer:
      'open-question digunakan untuk wawancara penelitian skripsi atau riset kualitatif, penyaringan kandidat kerja jarak jauh secara asinkron, survei kepuasan pelanggan, serta dokumentasi umpan balik komunitas tanpa harus menjadwalkan tatap muka.',
  },
  {
    id: 'find-creator',
    question: 'Bagaimana cara menemukan wawancara dari peneliti atau organisasi tertentu?',
    answer:
      'Ketik nama penyelenggara pada kolom pencarian di bagian Jelajahi Wawancara Aktif, lalu klik Mulai Wawancara pada kartu yang sesuai.',
  },
  {
    id: 'voice-result',
    question: 'Apa bentuk hasil akhir yang diterima penyelenggara wawancara?',
    answer:
      'Penyelenggara menerima rekaman suara asli beserta transkrip otomatis yang tertata per pertanyaan agar mudah didengar ulang, ditinjau, maupun diekspor ke Excel, JSON, dan ZIP.',
  },
  {
    id: 'google-drive-scope',
    question: 'Mengapa penyelenggara bisa menghubungkan Google Drive di panel admin?',
    answer:
      'Koneksi Google Drive bersifat opsional bagi penyelenggara untuk mencadangkan paket arsip wawancara ke folder pribadinya melalui izin folder khusus drive.file tanpa membaca berkas pribadi lain.',
  },
] as const;

export async function HomePage({ initialQuery = '' }: { initialQuery?: string } = {}) {
  let initialCatalog: PublicInterviewCatalogResult = { items: [], organizers: [] };
  let initialError: string | null = null;

  try {
    initialCatalog = await listPublicPublishedInterviews({
      query: initialQuery || undefined,
      limit: 48,
    });
  } catch {
    initialError =
      'Katalog wawancara belum dapat dimuat dari database saat ini. Coba muat ulang beberapa saat lagi.';
  }

  return (
    <div className="relative flex min-h-svh w-full flex-col overflow-x-clip bg-background">
      <LandingSeoJsonLd faqItems={FAQ_ITEMS} publicInterviews={initialCatalog.items} />
      <DotBackdrop />
      <LandingSiteHeader />

      <main className="relative z-10 flex flex-1 flex-col">
        <LandingHeroCard />

        <PublicInterviewCarouselSection
          initialCatalog={initialCatalog}
          initialError={initialError}
          initialQuery={initialQuery}
        />

        <RailSection id="workflow" className="pb-6 md:pb-8">
          <div className="relative border-y border-border bg-background">
            <CornerAnchorSquares />

            <div className="border-b border-border p-6 md:p-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="text-2xl leading-tight font-semibold tracking-tight text-foreground md:text-3xl">
                  Bagaimana satu sesi wawancara berjalan
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Alur dibuat sederhana agar responden cukup berbicara senyamannya, sementara hasil
                  wawancara langsung tersusun rapi untuk penyelenggara.
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-6 md:p-8">
              <LandingWorkflowDiagram />
            </div>

            <div className="grid grid-cols-1 border-t border-border lg:grid-cols-[7fr_5fr]">
              <div className="border-b border-border p-4 sm:p-6 lg:border-r lg:border-b-0">
                <GroupedSection>
                  <GroupedList>
                    {TUTORIAL_STEPS.map((item) => {
                      const StepIcon = item.icon;
                      return (
                        <GroupedListItem key={item.id} className="flex items-start gap-3.5">
                          <SkeuomorphicShelter size="sm" tone="neutral">
                            <StepIcon className="size-3.5" aria-hidden="true" />
                          </SkeuomorphicShelter>
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm font-medium text-foreground">{item.title}</h3>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {item.detail}
                            </p>
                          </div>
                        </GroupedListItem>
                      );
                    })}
                  </GroupedList>
                </GroupedSection>
              </div>

              <div id="privacy-archive" className="flex flex-col justify-center gap-3 p-6 md:p-8">
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  Arsip hasil wawancara &amp; kepatuhan privasi Google
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <strong>{APP_PUBLIC_INFO.APP_NAME}</strong> adalah platform wawancara suara online
                  dan arsip respons open-source berbasis web untuk riset kualitatif, rekrutmen jarak
                  jauh, serta evaluasi layanan. Penyelenggara menerima rekaman suara dan transkrip
                  terstruktur yang siap diunduh menjadi dokumen kerja.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Opsional bagi penyelenggara yang menghubungkan Google Drive, aplikasi hanya
                  meminta izin folder khusus <code>drive.file</code> dan tidak pernah membaca atau
                  mengubah berkas lain, serta melarang keras konten non-konsensual maupun konten
                  intim non-konsensual / Non-Consensual Intimate Imagery (NCII).
                </p>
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
                Ringkasan akses responden, cara menemukan wawancara, serta bentuk hasil wawancara.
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
                Kebijakan Privasi
              </Link>
              <Link
                href={PAGE_ROUTES.TERMS}
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              >
                Ketentuan Layanan
              </Link>
              <Link
                href={PAGE_ROUTES.SIGN_IN}
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
              >
                Masuk
              </Link>
            </nav>
          </div>
        </RailSection>
      </footer>
    </div>
  );
}
