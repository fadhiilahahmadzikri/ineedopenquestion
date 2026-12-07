'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id" className="dark">
      <body className="flex min-h-dvh items-center justify-center bg-zinc-950 px-5 text-zinc-100">
        <div className="flex max-w-sm flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center">
          <h1 className="text-lg font-semibold">Terjadi kesalahan aplikasi</h1>
          <button
            type="button"
            onClick={reset}
            className="h-11 rounded-lg bg-zinc-100 px-4 text-sm font-medium text-zinc-950"
          >
            Muat ulang
          </button>
        </div>
      </body>
    </html>
  );
}
