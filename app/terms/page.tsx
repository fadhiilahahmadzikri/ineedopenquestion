import Link from 'next/link';
import { PAGE_ROUTES } from '@/shared/config';

export const metadata = {
  title: 'Ketentuan Layanan | Platform Wawancara Suara',
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-6 py-12 text-sm leading-relaxed text-foreground">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Ketentuan Layanan</h1>
        <p className="text-xs text-muted-foreground">Platform Wawancara Suara · open-question</p>
      </div>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">1. Lingkup Penggunaan</h2>
        <p>
          Layanan ini disediakan untuk mengumpulkan, memutar, mengekspor, dan mencadangkan jawaban
          wawancara suara oleh pengelola yang berwenang.
        </p>
      </section>

      <section className="space-y-2 text-muted-foreground">
        <h2 className="text-base font-medium text-foreground">2. Tanggung Jawab Data &amp; Arsip</h2>
        <p>
          Pengelola wawancara bertanggung jawab memverifikasi kelengkapan salinan cadangan di
          saluran tujuan (Discord, Telegram, atau Google Drive pribadi) sebelum menghapus rekaman
          atau data sesi dari database utama.
        </p>
      </section>

      <div className="border-t border-border pt-4 text-xs text-muted-foreground">
        <Link href={PAGE_ROUTES.HOME} className="underline underline-offset-4 hover:text-foreground">
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
