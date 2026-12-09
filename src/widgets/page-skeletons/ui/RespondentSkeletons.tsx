import { Skeleton } from '@/shared/ui/skeleton';

export function RespondentOnboardingSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman pembuka wawancara"
      className="flex flex-1 flex-col justify-between gap-6 py-4"
    >
      <div className="space-y-3">
        <Skeleton className="h-6 w-24 rounded-full bg-white/10" />
        <Skeleton className="h-8 w-5/6 rounded-lg bg-white/12" />
        <Skeleton className="h-4 w-full bg-white/10" />
        <Skeleton className="h-4 w-3/4 bg-white/10" />
      </div>

      <div className="flex min-h-40 flex-1 items-center justify-center">
        <Skeleton className="size-36 rounded-full bg-white/10" />
      </div>

      <div className="space-y-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Skeleton className="h-12 w-full rounded-xl bg-white/12" />
        <Skeleton className="h-12 w-full rounded-xl bg-white/18" />
      </div>
    </div>
  );
}

export function RespondentRunSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat sesi pertanyaan"
      className="flex flex-1 flex-col justify-between gap-6 py-3"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-28 rounded-full bg-white/10" />
          <Skeleton className="size-8 rounded-lg bg-white/10" />
        </div>
        <Skeleton className="h-2 w-full rounded-full bg-white/12" />
        <div className="rounded-2xl bg-card/85 p-4 ring-1 ring-white/10">
          <Skeleton className="mb-2 h-4 w-24" />
          <Skeleton className="h-6 w-11/12" />
          <Skeleton className="mt-2 h-4 w-2/3" />
        </div>
      </div>

      <div className="flex min-h-40 flex-1 items-center justify-center">
        <Skeleton className="size-40 rounded-full bg-white/10" />
      </div>

      <div className="flex flex-col items-center gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Skeleton className="size-16 rounded-full bg-white/18" />
        <Skeleton className="h-4 w-36 bg-white/10" />
      </div>
    </div>
  );
}

export function RespondentDoneSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman selesai wawancara"
      className="flex flex-1 flex-col items-center justify-center gap-4 py-6"
    >
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface-tray p-1.5 ring-1 ring-white/[0.06] shadow-[var(--shadow-clerk-dialog)]">
        <div className="flex flex-col items-center gap-4 rounded-xl bg-card p-6 text-center ring-1 ring-white/[0.08]">
          <Skeleton className="size-16 rounded-full" />
          <Skeleton className="h-7 w-52 rounded-lg" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
        <div className="flex flex-col gap-2 px-2.5 pt-3 pb-1.5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function DocumentPageSkeleton() {
  return (
    <main
      role="status"
      aria-busy="true"
      aria-label="Memuat halaman dokumen"
      className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-7 px-6 py-12"
    >
      <header className="space-y-3 border-b border-border/60 pb-5">
        <Skeleton className="h-3.5 w-48" />
        <Skeleton className="h-8 w-72 max-w-full rounded-lg" />
        <Skeleton className="h-3.5 w-80 max-w-full" />
      </header>
      {Array.from({ length: 4 }).map((_, idx) => (
        <section key={idx} className="space-y-2.5">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
        </section>
      ))}
    </main>
  );
}
