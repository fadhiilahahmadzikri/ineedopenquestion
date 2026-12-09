'use client';

import Link from 'next/link';
import { PAGE_ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { buttonVariants } from '@/shared/ui/button';
import { FluidAmbientWave } from '@/shared/ui/fluid-ambient-wave';
import { DashedHorizontalRule } from '@/shared/ui/landing-rails';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';

const HERO_MASCOT_MESSAGES = [
  'Hai! Siap berbagi cerita lewat suara?',
  'Pilih kartu wawancara di bawah, langsung mulai!',
  'Tanpa login akun, cukup lewat browser saja.',
  'Cari nama pembuat wawancaramu di sini ya.',
  'Rekamanmu otomatis tersimpan dengan rapi.',
];

export function LandingHeroCard() {
  return (
    <section className="relative z-10 w-full px-2 pt-[68px] md:px-4 md:pt-[80px]">
      <div className="relative mx-auto w-full max-w-[1480px] py-2 md:py-2.5">
        <DashedHorizontalRule className="-top-2 hidden md:block" />

        <div className="relative isolate flex min-h-[460px] items-center overflow-hidden rounded-xl bg-[#060911] px-5 py-10 ring-1 ring-inset ring-white/10 shadow-[var(--shadow-clerk-dialog)] md:min-h-[520px] md:rounded-2xl md:px-10 md:py-14">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <FluidAmbientWave mode="contained" className="h-[74%] sm:h-[82%]" />
            <div
              className="absolute inset-0 md:hidden"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6, 9, 17, 0.86) 0%, rgba(6, 9, 17, 0.56) 55%, rgba(6, 9, 17, 0.25) 100%)',
              }}
            />
            <div
              className="absolute inset-0 hidden md:block"
              style={{
                background:
                  'linear-gradient(90deg, rgba(6, 9, 17, 0.94) 0%, rgba(6, 9, 17, 0.72) 48%, rgba(6, 9, 17, 0.16) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 mx-auto grid w-full max-w-[1140px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="flex max-w-[640px] flex-col items-start gap-5 text-left">
              <h1 className="text-3xl leading-[1.06] font-semibold tracking-tight text-white text-balance sm:text-5xl md:text-[52px]">
                Ceritakan pendapatmu lewat suara, selesai dalam hitungan menit
              </h1>

              <p className="max-w-[560px] text-sm leading-relaxed text-white/85 sm:text-base md:text-lg">
                open-question adalah platform wawancara suara untuk penelitian dan dokumentasi
                terstruktur. Cari nama pembuat wawancara di bawah lalu buka sesinya langsung tanpa
                perlu akun peserta.
              </p>

              <div className="flex w-full flex-wrap items-center gap-3 pt-1">
                <a
                  href="#discover"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#060911] shadow-[0_8px_24px_rgb(0_0_0/0.35)] transition-colors hover:bg-white/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto"
                >
                  Cari Pembuat Wawancara
                </a>

                <Link
                  href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'min-h-11 w-full rounded-xl border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white hover:bg-white/12 sm:w-auto',
                  )}
                >
                  Buat Wawancara
                </Link>
              </div>
            </div>

            <div className="relative flex min-h-[288px] w-full items-end justify-center sm:min-h-[320px]">
              <RetroGhostMascot
                positioning="container"
                confinement="strip"
                wanderEnabled={false}
                decoyEnabled={false}
                soundEnabled={true}
                enableBubble={true}
                fogColorHex="#060911"
                size={{ mobile: 168, desktop: 196 }}
                className="h-72 sm:h-80"
                idleMessages={HERO_MASCOT_MESSAGES}
                ariaLabel="Maskot interaktif open-question"
              />
            </div>
          </div>
        </div>

        <DashedHorizontalRule className="-bottom-2.5 hidden md:block" />
      </div>
    </section>
  );
}
