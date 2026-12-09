import { Card } from '@/shared/ui/card';
import { CornerAnchorSquares, DotBackdrop, RailSection } from '@/shared/ui/landing-rails';
import { Skeleton } from '@/shared/ui/skeleton';

/** Reusable 3-card snap carousel skeleton shared between route Suspense and search loading. */
export function PublicCarouselCardsSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat daftar wawancara"
      className="flex gap-4 overflow-hidden pb-2"
    >
      {Array.from({ length: 3 }).map((_, idx) => (
        <div key={idx} className="w-[88%] shrink-0 sm:w-[48%] lg:w-[32.2%]">
          <Card variant="tray" className="h-full p-1.5">
            <div className="flex h-full flex-col justify-between gap-4 rounded-xl bg-card p-5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="size-8 rounded-lg" />
                    <Skeleton className="h-3.5 w-28" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-md" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-4/5" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-2/3" />
                </div>
              </div>
              <div className="space-y-3.5 pt-1">
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-24 rounded-md" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                </div>
                <Skeleton className="h-11 w-full rounded-xl" />
              </div>
            </div>
          </Card>
        </div>
      ))}
    </div>
  );
}

/** Route-level Suspense skeleton matching HomePage structure (`/`). */
export function LandingSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman utama"
      className="relative flex min-h-svh w-full flex-col overflow-x-clip bg-background"
    >
      <DotBackdrop />

      <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/85">
        <div className="mx-auto flex h-[60px] w-full max-w-[1480px] items-center justify-between px-4 md:h-[72px] md:px-6">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="hidden items-center gap-5 md:flex">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col">
        <section className="relative z-10 w-full px-2 pt-[68px] md:px-4 md:pt-[80px]">
          <div className="relative mx-auto w-full max-w-[1480px] py-2 md:py-2.5">
            <div className="flex min-h-[460px] items-center rounded-xl bg-[#060911] px-5 py-10 ring-1 ring-inset ring-white/10 md:min-h-[520px] md:rounded-2xl md:px-10 md:py-14">
              <div className="mx-auto grid w-full max-w-[1140px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
                <div className="flex max-w-[640px] flex-col gap-4">
                  <Skeleton className="h-10 w-11/12 rounded-xl bg-white/10" />
                  <Skeleton className="h-10 w-3/4 rounded-xl bg-white/10" />
                  <Skeleton className="h-5 w-full max-w-lg bg-white/10" />
                  <div className="flex flex-wrap gap-3 pt-2">
                    <Skeleton className="h-11 w-48 rounded-xl bg-white/15" />
                    <Skeleton className="h-11 w-40 rounded-xl bg-white/10" />
                  </div>
                </div>
                <div className="flex min-h-[240px] items-center justify-center">
                  <Skeleton className="size-44 rounded-full bg-white/10" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <RailSection className="pt-4 pb-6 md:pt-6 md:pb-8">
          <div className="relative border-y border-border bg-background">
            <CornerAnchorSquares />
            <div className="space-y-4 border-b border-border p-5 sm:p-6 md:p-8">
              <Skeleton className="h-7 w-60" />
              <Skeleton className="h-4 w-96 max-w-full" />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Skeleton className="h-11 w-full rounded-xl md:max-w-md" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-11 w-40 rounded-xl" />
                  <Skeleton className="size-11 rounded-xl" />
                  <Skeleton className="size-11 rounded-xl" />
                </div>
              </div>
            </div>
            <div className="p-4 sm:p-6 md:p-8">
              <PublicCarouselCardsSkeleton />
            </div>
          </div>
        </RailSection>
      </main>
    </div>
  );
}
